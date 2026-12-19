import { describe, expect, it } from 'vitest';
import { detectDecimalSeparator, parseAmount, parseStatementCsv } from '../csv.js';
import { createRegistry, extractPdfTextLayer, readPdf } from '../pdf.js';
import { parseEml } from '../eml.js';
import { parseIcs } from '../ics.js';
import { parseRegister } from '../registers.js';
import { contentDigest, memorySeenStore, record, verdict } from '../dedupe.js';
import { containsIdentityNumber, maskSecrets } from '../mask.js';

const enc = (s: string) => new TextEncoder().encode(s);

describe('statement csv regressions', () => {
  it('Liberian dollars have cents: 12.34 LRD imports as 1234 minor units', () => {
    const csv = 'date,description,amount,currency\n2026-12-01,Shop,12.34,LRD\n';
    const result = parseStatementCsv(enc(csv), { date: 'date', description: 'description', amount: 'amount', currency: 'currency' }, '.');
    expect(result.rows[0]?.amountMinor).toBe(1234);
    expect(result.rows[0]?.currency).toBe('LRD');
  });

  it('a space-padded quoted description with a comma keeps its amount', () => {
    const csv = 'date,description,amount\n2026-12-01, "NETFLIX, INC",-15.49\n';
    const result = parseStatementCsv(enc(csv), { date: 'date', description: 'description', amount: 'amount' }, '.');
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]?.description).toBe('NETFLIX, INC');
    expect(result.rows[0]?.amountMinor).toBe(-1549);
  });

  it('an unterminated quote is reported malformed, not silently merged', () => {
    const csv = 'date,description,amount\n2026-12-01,Grocery,12.34\n2026-12-02, "unclosed memo,42.00\n2026-12-03,Shop,9.99\n';
    const result = parseStatementCsv(enc(csv), { date: 'date', description: 'description', amount: 'amount' }, '.');
    expect(result.malformed.some((m) => m.reason === 'unterminated quoted field')).toBe(true);
  });

  it('a stray quote inside an unquoted description does not swallow later rows', () => {
    const csv = 'date,description,amount\n2026-12-01,20" monitor sale,120.00\n2026-12-02,Grocery,12.34\n';
    const result = parseStatementCsv(enc(csv), { date: 'date', description: 'description', amount: 'amount' }, '.');
    expect(result.rows).toHaveLength(2);
    expect(result.rows[1]?.description).toBe('Grocery');
  });
});

describe('statement csv', () => {
  it('parses rows with a mapping profile and returns fields to confirm', () => {
    const csv = 'date,description,amount\n2026-12-01,Grocery,12.34\n2026-12-02,Salary,2500.00\n';
    const result = parseStatementCsv(enc(csv), { date: 'date', description: 'description', amount: 'amount' }, '.');
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]?.amountMinor).toBe(1234);
    expect(result.mustConfirm).toContain('decimal_separator');
    expect(result.mustConfirm).toContain('currency');
    expect(result.mustConfirm).toContain('debit_direction');
  });

  it('a malformed row is reported, never dropped silently', () => {
    const csv = 'date,description,amount\n2026-12-01,Grocery,12.34\nnot-a-date,broken,xyz\n';
    const result = parseStatementCsv(enc(csv), { date: 'date', description: 'description', amount: 'amount' }, '.');
    expect(result.rows).toHaveLength(1);
    expect(result.malformed).toHaveLength(1);
    expect(result.malformed[0]?.lineNumber).toBe(3);
  });

  it('detects the decimal separator and parses both styles', () => {
    expect(detectDecimalSeparator(['1,234.56', '10.00'])).toBe('.');
    expect(detectDecimalSeparator(['1.234,56', '10,00'])).toBe(',');
    expect(detectDecimalSeparator(['abc'])).toBeNull();
    expect(parseAmount('1.234,56', ',')).toBe(123456);
    expect(parseAmount('1,234.56', '.')).toBe(123456);
    expect(parseAmount('bogus', '.')).toBeNull();
  });
});

describe('pdf', () => {
  function fakePdfWithText(text: string): Uint8Array {
    const body = `%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\nstream\nBT (${text}) Tj ET\nendstream\n%%EOF`;
    return enc(body);
  }

  it('reads the text layer through a registered parser', async () => {
    const registry = createRegistry();
    registry.register('acme-bank', (text) => [{ raw: text }]);
    const result = await readPdf(fakePdfWithText('Statement December'), 'acme-bank', registry, null);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.rows[0]?.raw).toContain('Statement December');
  });

  it('a scan is passed to the OCR port', async () => {
    const scan = enc('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\nstream\n(binary image data)\nendstream\n%%EOF');
    expect(extractPdfTextLayer(scan)).toBeNull();
    const registry = createRegistry();
    registry.register('acme-bank', (text) => [{ raw: text }]);
    const noOcr = await readPdf(scan, 'acme-bank', registry, null);
    expect(!noOcr.ok && noOcr.error).toBe('SCAN_NEEDS_OCR');
    const withOcr = await readPdf(scan, 'acme-bank', registry, {
      read: async () => ({ ok: true, value: { fields: { brand: { text: 'brandx', region: { page: 1, x: 0, y: 0, w: 1, h: 1 }, confidence: 0.9, perChar: [] } } } }),
    });
    expect(withOcr.ok).toBe(true);
    if (withOcr.ok) expect(withOcr.value.rows[0]?.text).toBe('brandx');
  });

  it('rejects non-PDF bytes and unknown formats', async () => {
    const registry = createRegistry();
    const notPdf = await readPdf(enc('hello'), 'x', registry, null);
    expect(!notPdf.ok && notPdf.error).toBe('NOT_A_PDF');
    registry.register('a', () => []);
    const unknown = await readPdf(fakePdfWithText('text'), 'nope', registry, null);
    expect(!unknown.ok && unknown.error).toBe('UNKNOWN_FORMAT');
  });
});

describe('eml', () => {
  it('reads headers, the text body and the attachment list', () => {
    const eml = [
      'From: billing@example.com',
      'Subject: Invoice INV-100',
      'Content-Type: multipart/mixed; boundary="b1"',
      '',
      '--b1',
      'Content-Type: text/plain',
      '',
      'Your invoice is attached.',
      '--b1',
      'Content-Type: application/pdf',
      'Content-Disposition: attachment; filename="invoice.pdf"',
      '',
      'JVBERi0x',
      '--b1--',
    ].join('\r\n');
    const msg = parseEml(enc(eml));
    expect(msg.headers['from']).toBe('billing@example.com');
    expect(msg.textBody).toContain('invoice is attached');
    expect(msg.attachments).toEqual([{ filename: 'invoice.pdf', contentType: 'application/pdf' }]);
  });
});

describe('ics', () => {
  it('W20: keeps busy intervals only; titles and attendees dropped at parse time', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'DTSTART:20261220T100000Z',
      'DTEND:20261220T110000Z',
      'SUMMARY:Secret family dinner',
      'ATTENDEE:mailto:person@example.com',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const result = parseIcs(enc(ics));
    expect(result.intervals).toEqual([{ start: '2026-12-20T10:00:00.000Z', end: '2026-12-20T11:00:00.000Z' }]);
    expect(JSON.stringify(result)).not.toContain('Secret family dinner');
    expect(JSON.stringify(result)).not.toContain('person@example.com');
  });

  it('reports malformed events', () => {
    const ics = 'BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:not-a-date\nEND:VEVENT\nEND:VCALENDAR';
    const result = parseIcs(enc(ics));
    expect(result.malformed.length).toBeGreaterThan(0);
  });
});

describe('registers', () => {
  it('W11: a stale time or wrong unit is marked uncertain', () => {
    const csv = 'id,value,unit,at\nr1,42,furlongs,2026-12-18T00:00:00.000Z\nr2,10,kwh,2026-10-01T00:00:00.000Z\nr3,5,kwh,2026-12-18T00:00:00.000Z\n';
    const result = parseRegister(enc(csv), 'readings', '2026-12-19T00:00:00.000Z');
    expect(result.rows).toHaveLength(3);
    expect(result.rows[0]?.uncertain).toBe(true);
    expect(result.rows[0]?.uncertaintyReason).toContain('unknown unit');
    expect(result.rows[1]?.uncertain).toBe(true);
    expect(result.rows[1]?.uncertaintyReason).toBe('stale time');
    expect(result.rows[2]?.uncertain).toBe(false);
  });
});

describe('dedupe', () => {
  it('W22: the same statement twice gives no duplicate entries', async () => {
    const store = memorySeenStore();
    const digest = await contentDigest(enc('statement bytes'));
    expect(verdict(store, digest, 'ref-1')).toBe('new');
    record(store, digest, 'ref-1');
    expect(verdict(store, digest, 'ref-1')).toBe('duplicate_content');
    expect(verdict(store, await contentDigest(enc('different')), 'ref-1')).toBe('duplicate_reference');
    expect(verdict(store, await contentDigest(enc('different')), 'ref-2')).toBe('new');
  });
});

describe('W01 cross-format identity', () => {
  it('the same invoice as a PDF and as a mail file yields one obligation with two source references', async () => {
    const store = memorySeenStore();
    const pdfDigest = await contentDigest(enc('invoice pdf bytes'));
    const emlDigest = await contentDigest(enc('invoice mail bytes'));
    // Provider reference INV-100 is the join key across formats.
    expect(verdict(store, pdfDigest, 'INV-100')).toBe('new');
    record(store, pdfDigest, 'INV-100');
    expect(verdict(store, emlDigest, 'INV-100')).toBe('duplicate_reference');
  });
});

describe('masking', () => {
  it('W25: an identity number is masked before anything leaves', () => {
    expect(containsIdentityNumber('My SSN is 123-45-6789')).toBe(true);
    const { masked, hits } = maskSecrets('SSN 123-45-6789 and card 4111 1111 1111 1111');
    expect(masked).not.toContain('123-45-6789');
    expect(masked).not.toContain('4111 1111 1111 1111');
    expect(masked).toContain('[masked:ssn]');
    expect(hits.map((h) => h.kind)).toContain('ssn');
  });
});
