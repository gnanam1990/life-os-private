import type { Money } from '@lifeos/contracts';
import { allocate, canClose, onReply, type ClosureState, type FollowUp, type LedgerEntry, type MatchVerdict } from '@lifeos/core';

const TIME_WINDOW_MS = 72 * 3_600_000;

// Credits toward an obligation are often partial (W04), so reconciliation
// matches any posted credit in the currency, inside the time window, with a
// receipt, not exceeding the open amount. A credit larger than what is open
// is a candidate for review, never an automatic match.
function reconcileVerdict(entry: LedgerEntry, obligation: Obligation): MatchVerdict {
  if (entry.state !== 'posted' || entry.direction !== 'credit') return 'no_match';
  if (entry.amount.currency !== obligation.due.currency) return 'no_match';
  if (Math.abs(Date.parse(entry.at) - Date.parse(obligation.expectedDate)) > TIME_WINDOW_MS) return 'candidate';
  if (!entry.hasReceipt) return 'candidate';
  if (entry.amount.amountMinor > obligation.due.amountMinor) return 'candidate';
  return 'match';
}

// Finance and recovery (plan §21 #3, procedure §27 A steps 1-6).

export interface Obligation {
  id: string;
  due: Money;
  counterparty: string;
  expectedDate: string;
  state: 'open' | 'follow_up_queued' | 'follow_up_sent' | 'closed';
  closure: ClosureState | null;
}

// Step 2-3: match credits against the obligation in the documented order.
export function reconcile(
  obligation: Obligation,
  entries: readonly LedgerEntry[],
  existingAllocations: readonly { creditEntryId: string; obligationId: string; amountMinor: number }[],
): {
  verdicts: readonly { entryId: string; verdict: MatchVerdict }[];
  openMinor: number;
  newAllocations: readonly { creditEntryId: string; obligationId: string; amountMinor: number }[];
} {
  const verdicts = entries.map((e) => ({ entryId: e.id, verdict: reconcileVerdict(e, obligation) }));
  const matches = entries.filter((e, i) => verdicts[i]?.verdict === 'match');
  const result = allocate(obligation, matches, existingAllocations);
  if (!result.ok) {
    // A repeated bank row (W22): the earlier allocation stands; open reflects it.
    const alreadyAllocated = existingAllocations
      .filter((a) => a.obligationId === obligation.id)
      .reduce((sum, a) => sum + a.amountMinor, 0);
    return { verdicts, openMinor: obligation.due.amountMinor - alreadyAllocated, newAllocations: [] };
  }
  return { verdicts, openMinor: result.value.openMinor, newAllocations: result.value.allocations };
}

// Step 5: one follow-up, paused on any reply (W05).
export function replyArrived(followUp: FollowUp): FollowUp {
  return onReply(followUp);
}

// Step 6: closure — a matching amount alone cannot close a case.
export function closeObligation(
  obligation: Obligation,
  evidence: { matchedAmount: boolean; providerConfirmed: boolean; ownerConfirmed: boolean; denied?: boolean; withdrawn?: boolean },
): Obligation {
  if (evidence.denied === true) return { ...obligation, state: 'closed', closure: 'denied' };
  if (evidence.withdrawn === true) return { ...obligation, state: 'closed', closure: 'withdrawn' };
  const closure = canClose(evidence);
  if (closure === null) return obligation;
  return { ...obligation, state: 'closed', closure };
}

// Unmatched or split transactions go to review.
export function needsReview(verdict: MatchVerdict): boolean {
  return verdict === 'candidate';
}
