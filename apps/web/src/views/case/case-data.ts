import type { Case, Decision, Envelope, Money, Offer, Quote, TripComponent, Watch } from '@lifeos/contracts';
import { engineInputFromRecords } from '@lifeos/app-core/engine-input';
import type { EngineInput } from '@lifeos/core';
import type { Transport } from '../../transport.js';

// The GET /v1/cases/{id} payload: the case and every owner-entered input, so
// the page computes sliders and opinions in code without another call.
export interface OcrField {
  text: string;
  confidence: number;
  perChar: number[];
}

export interface CaseDocument {
  id: string;
  mime: string;
  createdAt: string;
  reading: { fields: Partial<Record<'brand' | 'modelNumber' | 'purchaseDate' | 'amountPaid', OcrField>> };
}

export interface CasePayload {
  case: Case;
  workspaceName: string | null;
  offers: Offer[];
  envelope: Envelope | null;
  quote: Quote | null;
  tripComponents: TripComponent[];
  decision: Decision | null;
  watches: Watch[];
  documents: CaseDocument[];
}

export interface CaseTabProps {
  transport: Transport;
  data: CasePayload;
  /** Reload the case after a write so every tab shows the stored state. */
  reload: () => void;
}

export function engineInputFor(data: CasePayload, nowIso = new Date().toISOString()): EngineInput {
  return engineInputFromRecords({
    theCase: data.case,
    envelope: data.envelope,
    tripComponents: data.tripComponents,
    quotes: data.quote === null ? [] : [data.quote],
    offers: data.offers,
    nowIso,
  });
}

/** "1234.50" in the case currency to integer minor units; null when not a number. */
export function toMinor(text: string): number | null {
  const trimmed = text.trim().replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const [whole, fraction = ''] = trimmed.split('.');
  return Number.parseInt(whole as string, 10) * 100 + Number.parseInt(fraction.padEnd(2, '0'), 10);
}

export function money(amountMinor: number, currency: string): Money {
  return { amountMinor, currency };
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export const CALCULATED_TEMPLATES = new Set(['repair_or_replace', 'buy_or_wait']);
