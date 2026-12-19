// CSV registers: assets, stock, holdings, readings (time + unit), issued
// invoices. A stale time or the wrong unit is marked uncertain, never dropped.

import { parseCsvRecords, type MalformedRow } from './csv.js';

export type RegisterKind = 'assets' | 'stock' | 'holdings' | 'readings' | 'invoices';

export interface RegisterRow {
  fields: Readonly<Record<string, string>>;
  uncertain: boolean;
  uncertaintyReason: string | null;
}

export interface RegisterResult {
  rows: readonly RegisterRow[];
  malformed: readonly MalformedRow[];
  mustConfirm: readonly string[];
}

const REQUIRED: Readonly<Record<RegisterKind, readonly string[]>> = {
  assets: ['id', 'kind', 'brand', 'model'],
  stock: ['id', 'sku', 'quantity'],
  holdings: ['id', 'symbol', 'quantity'],
  readings: ['id', 'value', 'unit', 'at'],
  invoices: ['id', 'number', 'amount_minor', 'issued_at'],
};

const KNOWN_UNITS: readonly string[] = ['l', 'ml', 'kg', 'g', 'km', 'mi', 'kwh', 'units', 'mm', 'cm', 'm'];

const STALE_AFTER_DAYS = 45;

export function parseRegister(
  bytes: Uint8Array,
  kind: RegisterKind,
  nowIso: string,
): RegisterResult {
  const text = new TextDecoder().decode(bytes);
  const { records } = parseCsvRecords(text);
  const header = (records[0] ?? []).map((h) => h.trim().toLowerCase());
  const mustConfirm: string[] = [];
  for (const col of REQUIRED[kind]) {
    if (!header.includes(col)) mustConfirm.push(`missing column: ${col}`);
  }
  if (mustConfirm.length > 0) return { rows: [], malformed: [], mustConfirm };
  const rows: RegisterRow[] = [];
  const malformed: MalformedRow[] = [];
  const nowMs = Date.parse(nowIso);
  for (let i = 1; i < records.length; i += 1) {
    const cells = records[i] as readonly string[];
    const raw = cells.join(',');
    if (cells.length !== header.length) {
      malformed.push({ lineNumber: i + 1, raw, reason: 'wrong column count' });
      continue;
    }
    const fields: Record<string, string> = {};
    header.forEach((name, idx) => {
      fields[name] = (cells[idx] ?? '').trim();
    });
    let uncertain = false;
    let uncertaintyReason: string | null = null;
    if (kind === 'readings') {
      const unit = (fields['unit'] ?? '').toLowerCase();
      if (!KNOWN_UNITS.includes(unit)) {
        uncertain = true;
        uncertaintyReason = `unknown unit: ${fields['unit'] ?? ''}`;
      }
      const at = fields['at'] ?? '';
      const atMs = Date.parse(at);
      if (Number.isNaN(atMs)) {
        malformed.push({ lineNumber: i + 1, raw, reason: 'unparseable time' });
        continue;
      }
      if (nowMs - atMs > STALE_AFTER_DAYS * 86_400_000) {
        uncertain = true;
        uncertaintyReason = 'stale time';
      }
    }
    rows.push({ fields, uncertain, uncertaintyReason });
  }
  return { rows, malformed, mustConfirm: kind === 'readings' ? ['units'] : [] };
}
