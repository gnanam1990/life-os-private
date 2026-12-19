// Statement CSV import with column-mapping profiles. The decimal separator,
// the currency and the debit direction are returned as fields the owner must
// confirm — never guessed silently.

export interface ColumnMapping {
  date: string;
  description: string;
  amount: string;
  currency?: string;
}

export interface StatementRow {
  date: string;
  description: string;
  amountMinor: number;
  currency: string | null;
  reference: string | null;
}

export interface MalformedRow {
  lineNumber: number;
  raw: string;
  reason: string;
}

export interface ImportResult<T> {
  rows: readonly T[];
  malformed: readonly MalformedRow[];
  mustConfirm: readonly string[];
}

// ISO-4217 currencies with no minor unit: their amounts are already minor.
const ZERO_DECIMAL = new Set(['BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF']);

// Splits full text into records; a newline inside quotes does not end a record.
// `unterminatedQuote` reports a quote that never closed: everything after it
// folded into one cell, which callers must surface instead of accepting.
export function parseCsvRecords(text: string): { records: readonly (readonly string[])[]; unterminatedQuote: boolean } {
  const records: string[][] = [];
  let cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i] as string;
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') inQuotes = false;
      else current += ch;
    } else if (ch === '"' && current.trim() === '') {
      // Quoting opens at the start of a cell; padding before the quote is dropped.
      current = '';
      inQuotes = true;
    }
    else if (ch === ',') {
      cells.push(current);
      current = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      cells.push(current);
      current = '';
      if (cells.some((c) => c.trim() !== '')) records.push(cells);
      cells = [];
    } else current += ch;
  }
  cells.push(current);
  if (cells.some((c) => c.trim() !== '')) records.push(cells);
  return { records, unterminatedQuote: inQuotes };
}

export function parseCsvLine(line: string): readonly string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i] as string;
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') inQuotes = false;
      else current += ch;
    } else if (ch === '"' && current.trim() === '') {
      // Quoting opens at the start of a cell; padding before the quote is dropped.
      current = '';
      inQuotes = true;
    }
    else if (ch === ',') {
      cells.push(current);
      current = '';
    } else current += ch;
  }
  cells.push(current);
  return cells;
}

// Returns null when the separator cannot be determined from the samples.
export function detectDecimalSeparator(samples: readonly string[]): ',' | '.' | null {
  let comma = 0;
  let dot = 0;
  for (const s of samples) {
    if (/^\d{1,3}(,\d{3})*\.\d{2}$/.test(s)) dot += 1;
    else if (/^\d{1,3}(\.\d{3})*,\d{2}$/.test(s)) comma += 1;
  }
  if (dot > comma) return '.';
  if (comma > dot) return ',';
  return null;
}

// Strict grouping: with '.' as decimal separator, commas must be proper
// thousands groups (and vice versa). A stray separator is rejected, never
// reinterpreted as a different magnitude.
export function parseAmount(raw: string, separator: ',' | '.', exponent = 2): number | null {
  const trimmed = raw.trim();
  const shape = separator === ','
    ? /^-?(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/
    : /^-?(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/;
  if (!shape.test(trimmed)) return null;
  const cleaned = separator === ',' ? trimmed.replaceAll('.', '').replace(',', '.') : trimmed.replaceAll(',', '');
  const negative = cleaned.startsWith('-');
  const [whole, frac = ''] = cleaned.replace('-', '').split('.');
  const fracPadded = (frac + '0'.repeat(exponent)).slice(0, exponent);
  const minor = Number.parseInt(whole ?? '0', 10) * 10 ** exponent + (fracPadded === '' ? 0 : Number.parseInt(fracPadded, 10));
  return negative ? -minor : minor;
}

export function parseStatementCsv(
  bytes: Uint8Array,
  mapping: ColumnMapping,
  separator: ',' | '.',
): ImportResult<StatementRow> {
  const text = new TextDecoder().decode(bytes);
  const { records, unterminatedQuote } = parseCsvRecords(text);
  const header = (records[0] ?? []).map((h) => h.trim().toLowerCase());
  const colIndex = new Map<string, number>();
  header.forEach((name, i) => colIndex.set(name, i));
  for (const key of [mapping.date, mapping.description, mapping.amount]) {
    if (!colIndex.has(key.toLowerCase())) {
      return { rows: [], malformed: [], mustConfirm: [`missing column: ${key}`] };
    }
  }
  const currencyIdx = mapping.currency !== undefined ? colIndex.get(mapping.currency.toLowerCase()) : undefined;
  if (mapping.currency !== undefined && currencyIdx === undefined) {
    return { rows: [], malformed: [], mustConfirm: [`missing column: ${mapping.currency}`] };
  }
  const rows: StatementRow[] = [];
  const malformed: MalformedRow[] = [];
  for (let i = 1; i < records.length; i += 1) {
    const cells = records[i] as readonly string[];
    const raw = cells.join(',');
    const date = cells[colIndex.get(mapping.date.toLowerCase()) as number]?.trim() ?? '';
    const description = cells[colIndex.get(mapping.description.toLowerCase()) as number]?.trim() ?? '';
    const amountRaw = cells[colIndex.get(mapping.amount.toLowerCase()) as number]?.trim() ?? '';
    const currencyRaw = currencyIdx !== undefined ? (cells[currencyIdx]?.trim() ?? '') : '';
    const currency = /^[A-Z]{3}$/.test(currencyRaw) ? currencyRaw : null;
    const exponent = currency !== null && ZERO_DECIMAL.has(currency) ? 0 : 2;
    const amountMinor = parseAmount(amountRaw, separator, exponent);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || description === '' || amountMinor === null) {
      malformed.push({ lineNumber: i + 1, raw, reason: 'unparseable date, description or amount' });
      continue;
    }
    rows.push({ date, description, amountMinor, currency, reference: null });
  }
  // An unterminated quote means later transactions folded into one memo:
  // report the damage instead of silently accepting the merged row.
  if (unterminatedQuote) {
    malformed.push({ lineNumber: records.length, raw: '', reason: 'unterminated quoted field' });
  }
  return { rows, malformed, mustConfirm: ['decimal_separator', 'currency', 'debit_direction'] };
}
