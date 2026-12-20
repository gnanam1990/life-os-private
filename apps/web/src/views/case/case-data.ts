import type { Case, Decision, Envelope, Money, Offer, Opinion, Quote, TripComponent, Watch } from '@lifeos/contracts';
import { engineInputFromRecords } from '@lifeos/app-core/engine-input';
import { buildPurchaseScenarios, buildScenarios, type EngineInput, type ScenarioOutput } from '@lifeos/core';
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
  /** The case's workspace model route (local, states_only, text_with_preview, none); absent from older hosts. */
  workspaceRoute?: string | null;
  offers: Offer[];
  envelope: Envelope | null;
  quote: Quote | null;
  tripComponents: TripComponent[];
  decision: Decision | null;
  watches: Watch[];
  documents: CaseDocument[];
  /** Opinions the service computed; the Mirror comes from the owner's confirmed past decisions. */
  opinions?: Opinion[];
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

// The words of each calculated option, as every surface shows them. A template's own
// alternatives that are not listed read as their plain words ("sell", "keep").
const OPTION_WORDS: Readonly<Record<string, string>> = {
  repair: 'Repair',
  replace: 'Replace',
  buy: 'Buy now',
  wait: 'Wait',
  watch: 'Watch the price',
  drop: 'Do not buy',
};

/** "Repair", "Buy now", "Watch the price": the option's words, never its raw ID. */
export function optionWord(optionId: string): string {
  const known = OPTION_WORDS[optionId];
  if (known !== undefined) return known;
  const words = optionId.replace(/_/g, ' ').trim();
  return words.length === 0 ? optionId : `${words[0]?.toUpperCase() ?? ''}${words.slice(1)}`;
}

const snakeId =(value: string): string => value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'item';

/**
 * No budget is stored for the case. The core then leaves every remaining amount unknown
 * (`EngineInput.envelope` is null); the page only uses this to say why.
 */
/** An offer cannot be ranked while its price or delivery is missing (the engine's rule). */
export function offerIncomplete(o: Pick<CasePayload['offers'][number], 'price' | 'delivery'>): boolean {
  return [o.price, o.delivery].some((m) => m.value === null);
}

export function budgetMissing(data: CasePayload): boolean {
  return data.envelope === null;
}

/** The calculated scenarios of a case, computed in the page; empty for a template without a calculation. */
export function caseScenarios(data: CasePayload): readonly ScenarioOutput[] {
  if (!CALCULATED_TEMPLATES.has(data.case.template)) return [];
  const input = engineInputFor(data);
  return data.case.template === 'buy_or_wait' ? buildPurchaseScenarios(input) : buildScenarios(input);
}

/** The option IDs of a case: its calculated scenarios and the alternatives its template names. */
export function caseOptionIds(data: CasePayload): string[] {
  const template = data.case.template;
  const alternatives = template.includes('_or_') ? template.split('_or_') : [];
  return [...new Set([...caseScenarios(data).map((s) => s.optionId), ...alternatives].map(snakeId))];
}

/**
 * The record IDs a generated board for this case may name, as the server's case pipeline
 * allowed them: the case, its offers and watches, and its options.
 */
export function boardIds(data: CasePayload): Set<string> {
  return new Set([data.case.id, ...data.offers.map((o) => o.id), ...data.watches.map((w) => w.id), ...caseOptionIds(data)]);
}
