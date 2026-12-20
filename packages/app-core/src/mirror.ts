// The Mirror opinion for a case (M11 step 3, D-mirror-bands): the owner's confirmed past
// decisions in the same type, urgency band and price-to-budget band. Built only from the vault's
// own records; amounts are reduced to bands before they are compared.
import type { Case, Decision, Envelope, Offer, Opinion, Quote, TripComponent } from '@lifeos/contracts';
import { comparableDecision, mirrorQuery, mirrorStance, opinionRecord, type MirrorCaseFacts } from '@lifeos/core';
import type { VaultRepos } from './core-types.js';

/** M11: the owner's setting, default 3. */
export const DEFAULT_MIRROR_MIN = 3;

interface CaseRecords {
  envelopes: readonly Envelope[];
  quotes: readonly Quote[];
  offers: readonly Offer[];
  tripComponents: readonly TripComponent[];
}

function offerCost(o: Offer): number | null {
  if (o.excluded === true || o.price.value === null || o.delivery.value === null) return null;
  return o.price.value.amountMinor + o.delivery.value.amountMinor;
}

export function caseFacts(theCase: Case, records: CaseRecords, atIso: string): MirrorCaseFacts {
  const own = <T extends { caseId: string | null }>(rows: readonly T[]) => rows.filter((r) => r.caseId === theCase.id);
  const quotes = own(records.quotes);
  const costs = [...quotes.map((q) => q.amount.amountMinor), ...own(records.offers).map(offerCost)].filter((c): c is number => c !== null);
  const envelope = records.envelopes.find((e) => e.caseId === theCase.id) ?? null;
  return {
    template: theCase.template,
    budgetMinor: envelope?.amount.amountMinor ?? null,
    optionCostsMinor: costs,
    deadlines: [...quotes.map((q) => q.validUntil), ...own(records.tripComponents).map((t) => t.refundableUntil)],
    atIso,
  };
}

async function mirrorMin(repos: VaultRepos): Promise<number> {
  await repos.vault.db.execute('CREATE TABLE IF NOT EXISTS settings_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
  const rows = await repos.vault.db.query<{ v: string }>('SELECT v FROM settings_kv WHERE k = ?', ['MIRROR_MIN_COMPARABLE']);
  try {
    const value: unknown = rows[0] !== undefined ? JSON.parse(rows[0].v) : null;
    return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : DEFAULT_MIRROR_MIN;
  } catch {
    return DEFAULT_MIRROR_MIN;
  }
}

export async function mirrorOpinion(repos: VaultRepos, theCase: Case, nowIso: string): Promise<Opinion> {
  const vaultId = theCase.vaultId;
  const [cases, decisions, envelopes, quotes, offers, tripComponents, min] = await Promise.all([
    repos.cases.findAll(vaultId),
    repos.decisions.findAll(vaultId),
    repos.envelopes.findAll(vaultId),
    repos.quotes.findAll(vaultId),
    repos.offers.findAll(vaultId),
    repos.tripComponents.findAll(vaultId),
    mirrorMin(repos),
  ]);
  const records = { envelopes, quotes, offers, tripComponents };
  const byId = new Map(cases.map((c) => [c.id, c]));
  const past = decisions
    .filter((d: Decision) => d.caseId !== theCase.id)
    .flatMap((d) => {
      const pastCase = byId.get(d.caseId);
      return pastCase === undefined ? [] : [comparableDecision(caseFacts(pastCase, records, d.decidedAt), d.choice, d.outcome)];
    });
  const result = mirrorStance(past, mirrorQuery(caseFacts(theCase, records, nowIso)), min);
  const reasons = result.abstained
    ? [`${result.comparableCount} of ${min} comparable confirmed decisions`]
    : [`${result.comparableCount} comparable confirmed decisions`];
  return opinionRecord({ caseId: theCase.id, vaultId }, 'mirror', result.stance, reasons, result.abstained, result.comparableCount);
}
