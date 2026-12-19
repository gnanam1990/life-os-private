import {
  EnvelopeSchema,
  MoneySchema,
  OfferSchema,
  OWNER_ENTERED_SOURCE,
  QuoteSchema,
  TripComponentSchema,
  type ApiEnvelope,
  type Case,
  type Envelope,
  type LabeledMoney,
  type Money,
  type Offer,
  type Quote,
  type TripComponent,
} from '@lifeos/contracts';
import type { Repository } from '@lifeos/store';
import { z } from 'zod';
import type { CoreRequest, ErrorCode } from '../core.js';

// Owner-entered case inputs: the budget envelope, the repair quote, the trip
// components and offers the owner saw somewhere. Every figure is labelled
// owner-entered and must be in the case currency; nothing here calls outside.

export interface CaseInputDeps {
  cases: Repository<Case>;
  envelopes: Repository<Envelope>;
  quotes: Repository<Quote>;
  tripComponents: Repository<TripComponent>;
  offers: Repository<Offer>;
  nowIso: () => string;
  newId: (prefix: string) => string;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
// A date the owner types names a whole day: it ends at the last second of it.
const endOfDay = (day: string): string => `${day}T23:59:59Z`;

const EnvelopeBody = z.strictObject({ amount: MoneySchema, tightMargin: MoneySchema });
const QuoteBody = z.strictObject({
  amount: MoneySchema,
  includes: z.array(z.string().min(1)).max(20),
  validUntil: z.string().regex(DAY),
});
const TripBody = z.strictObject({
  name: z.string().min(1).max(120),
  amount: MoneySchema,
  locked: z.boolean(),
  refundableUntil: z.union([z.string().regex(DAY), z.null()]),
});
const TripPatchBody = z.strictObject({ locked: z.boolean().optional(), enabled: z.boolean().optional() });
const OfferBody = z.strictObject({
  title: z.string().min(1).max(200),
  seller: z.string().min(1).max(120),
  price: MoneySchema,
  delivery: MoneySchema.optional(),
  installation: MoneySchema.optional(),
  discount: MoneySchema.optional(),
  condition: z.enum(['new', 'used', 'refurbished', 'unknown']),
  // Optional: a shop's spoken or written quote has no listing link (D-offer-url-optional).
  url: z.union([z.string().regex(/^https?:\/\/\S+$/), z.null()]).optional(),
});

function ok(data: unknown, revision?: number): ApiEnvelope {
  return { success: true, data, error: null, meta: revision !== undefined ? { revision } : {} } as ApiEnvelope;
}

function fail(code: ErrorCode, message: string): ApiEnvelope {
  return { success: false, data: null, error: { code, message, fields: {} }, meta: {} } as ApiEnvelope;
}

function sameCurrency(theCase: Case, amounts: readonly (Money | undefined)[]): boolean {
  return amounts.every((m) => m === undefined || m.currency === theCase.currency);
}

async function caseOf(req: CoreRequest, caseId: string, deps: CaseInputDeps): Promise<Case | null> {
  return deps.cases.findById(req.context.vaultId, caseId);
}

function writeError(error: string): ApiEnvelope {
  if (error === 'CONFLICT_STALE_REVISION') return fail('CONFLICT_STALE_REVISION', 'the record changed; reload it');
  if (error === 'NOT_FOUND') return fail('NOT_FOUND', 'no such record');
  return fail('VALIDATION_FAILED', 'the record failed validation');
}

export async function putEnvelope(req: CoreRequest, caseId: string, deps: CaseInputDeps): Promise<ApiEnvelope> {
  const theCase = await caseOf(req, caseId, deps);
  if (theCase === null) return fail('NOT_FOUND', 'no such case');
  const parsed = EnvelopeBody.safeParse(req.body);
  if (!parsed.success) return fail('VALIDATION_FAILED', 'amount and tightMargin must be money in minor units');
  if (!sameCurrency(theCase, [parsed.data.amount, parsed.data.tightMargin])) {
    return fail('CURRENCY_MISMATCH', `the envelope must be in ${theCase.currency}`);
  }
  const stamp = deps.nowIso();
  const existing = await deps.envelopes.findById(req.context.vaultId, caseId);
  if (existing === null) {
    const created = EnvelopeSchema.safeParse({
      caseId, ...parsed.data, vaultId: theCase.vaultId, revision: 1, createdAt: stamp, updatedAt: stamp,
    });
    if (!created.success) return fail('VALIDATION_FAILED', 'envelope failed validation');
    const written = await deps.envelopes.create(created.data, { requestId: req.context.requestId });
    return written.ok ? ok(written.value, written.value.revision) : writeError(written.error);
  }
  if (req.context.expectedRevision === undefined) return fail('VALIDATION_FAILED', 'expectedRevision is required');
  const written = await deps.envelopes.update(
    { ...existing, ...parsed.data, updatedAt: stamp },
    { requestId: req.context.requestId, expectedRevision: req.context.expectedRevision },
  );
  return written.ok ? ok(written.value, written.value.revision) : writeError(written.error);
}

export async function putQuote(req: CoreRequest, caseId: string, deps: CaseInputDeps): Promise<ApiEnvelope> {
  const theCase = await caseOf(req, caseId, deps);
  if (theCase === null) return fail('NOT_FOUND', 'no such case');
  const parsed = QuoteBody.safeParse(req.body);
  if (!parsed.success) return fail('VALIDATION_FAILED', 'amount, includes and validUntil (YYYY-MM-DD) are required');
  if (!sameCurrency(theCase, [parsed.data.amount])) return fail('CURRENCY_MISMATCH', `the quote must be in ${theCase.currency}`);
  const stamp = deps.nowIso();
  const fields = { amount: parsed.data.amount, includes: parsed.data.includes, validUntil: endOfDay(parsed.data.validUntil) };
  const existing = (await deps.quotes.findAll(req.context.vaultId)).find((q) => q.caseId === caseId);
  if (existing === undefined) {
    const created = QuoteSchema.safeParse({
      id: deps.newId('quote'), caseId, ...fields, evidenceId: null,
      vaultId: theCase.vaultId, revision: 1, createdAt: stamp, updatedAt: stamp,
    });
    if (!created.success) return fail('VALIDATION_FAILED', 'quote failed validation');
    const written = await deps.quotes.create(created.data, { requestId: req.context.requestId });
    return written.ok ? ok(written.value, written.value.revision) : writeError(written.error);
  }
  if (req.context.expectedRevision === undefined) return fail('VALIDATION_FAILED', 'expectedRevision is required');
  const written = await deps.quotes.update(
    { ...existing, ...fields, updatedAt: stamp },
    { requestId: req.context.requestId, expectedRevision: req.context.expectedRevision },
  );
  return written.ok ? ok(written.value, written.value.revision) : writeError(written.error);
}

export async function addTripComponent(req: CoreRequest, caseId: string, deps: CaseInputDeps): Promise<ApiEnvelope> {
  const theCase = await caseOf(req, caseId, deps);
  if (theCase === null) return fail('NOT_FOUND', 'no such case');
  const parsed = TripBody.safeParse(req.body);
  if (!parsed.success) return fail('VALIDATION_FAILED', 'name, amount, locked and refundableUntil are required');
  if (!sameCurrency(theCase, [parsed.data.amount])) return fail('CURRENCY_MISMATCH', `trip costs must be in ${theCase.currency}`);
  const stamp = deps.nowIso();
  const candidate = TripComponentSchema.safeParse({
    id: deps.newId('comp'),
    caseId,
    name: parsed.data.name,
    amount: parsed.data.amount,
    locked: parsed.data.locked,
    enabled: true,
    refundableUntil: parsed.data.refundableUntil === null ? null : endOfDay(parsed.data.refundableUntil),
    vaultId: theCase.vaultId,
    revision: 1,
    createdAt: stamp,
    updatedAt: stamp,
  });
  if (!candidate.success) return fail('VALIDATION_FAILED', 'trip component failed validation');
  const written = await deps.tripComponents.create(candidate.data, { requestId: req.context.requestId });
  return written.ok ? ok(written.value, written.value.revision) : writeError(written.error);
}

export async function patchTripComponent(
  req: CoreRequest,
  caseId: string,
  componentId: string,
  deps: CaseInputDeps,
): Promise<ApiEnvelope> {
  const found = await deps.tripComponents.findById(req.context.vaultId, componentId);
  if (found === null || found.caseId !== caseId) return fail('NOT_FOUND', 'no such trip component');
  const parsed = TripPatchBody.safeParse(req.body ?? {});
  if (!parsed.success) return fail('VALIDATION_FAILED', 'locked and enabled must be booleans');
  if (req.context.expectedRevision === undefined) return fail('VALIDATION_FAILED', 'expectedRevision is required');
  const written = await deps.tripComponents.update(
    {
      ...found,
      ...(parsed.data.locked !== undefined ? { locked: parsed.data.locked } : {}),
      ...(parsed.data.enabled !== undefined ? { enabled: parsed.data.enabled } : {}),
      updatedAt: deps.nowIso(),
    },
    { requestId: req.context.requestId, expectedRevision: req.context.expectedRevision },
  );
  return written.ok ? ok(written.value, written.value.revision) : writeError(written.error);
}

function ownerEntered(value: Money | undefined, stamp: string): LabeledMoney {
  return value === undefined ? { value: null, label: 'missing' } : { value, label: 'owner_entered', observedAt: stamp };
}

export async function addOwnerOffer(req: CoreRequest, caseId: string, deps: CaseInputDeps): Promise<ApiEnvelope> {
  const theCase = await caseOf(req, caseId, deps);
  if (theCase === null) return fail('NOT_FOUND', 'no such case');
  const parsed = OfferBody.safeParse(req.body);
  if (!parsed.success) return fail('VALIDATION_FAILED', 'title, seller, price and condition are required; a link, when given, must start with http:// or https://');
  const body = parsed.data;
  if (!sameCurrency(theCase, [body.price, body.delivery, body.installation, body.discount])) {
    return fail('CURRENCY_MISMATCH', `offers are compared in ${theCase.currency} only`);
  }
  if (body.discount !== undefined && body.discount.amountMinor < 0) return fail('VALIDATION_FAILED', 'discount must not be negative');
  const stamp = deps.nowIso();
  const id = deps.newId('offer');
  const candidate = OfferSchema.safeParse({
    id,
    caseId,
    title: body.title,
    price: ownerEntered(body.price, stamp),
    delivery: ownerEntered(body.delivery, stamp),
    installation: ownerEntered(body.installation, stamp),
    discount: ownerEntered(body.discount, stamp),
    seller: body.seller,
    condition: body.condition,
    rating: null,
    reviewCount: null,
    url: body.url ?? null,
    match: 'exact',
    excluded: false,
    sourceEndpoint: OWNER_ENTERED_SOURCE,
    fetchedAt: stamp,
    runId: `owner_${id}`,
    vaultId: theCase.vaultId,
    revision: 1,
    createdAt: stamp,
    updatedAt: stamp,
  });
  if (!candidate.success) return fail('VALIDATION_FAILED', 'offer failed validation');
  const written = await deps.offers.create(candidate.data, { requestId: req.context.requestId });
  return written.ok ? ok(written.value, written.value.revision) : writeError(written.error);
}
