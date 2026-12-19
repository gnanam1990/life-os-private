// Subscriptions (plan §21 #4): find recurring rows in imported statements and
// open a renewal case. Closes when the provider's confirmation is attached.
// Email silence cannot prove inactivity.

export interface StatementRowLike {
  date: string;
  description: string;
  amountMinor: number;
  currency?: string | null;
}

export interface RecurringCharge {
  merchant: string;
  amountMinor: number;
  currency: string | null;
  occurrences: readonly string[];
}

// Recurring = same merchant, same amount, at least two rows.
export function findRecurring(rows: readonly StatementRowLike[]): readonly RecurringCharge[] {
  const byKey = new Map<string, StatementRowLike[]>();
  for (const row of rows) {
    // Merchant, amount and currency together identify a recurring charge.
    const key = `${row.description.trim().toLowerCase()}\x00${row.amountMinor}\x00${row.currency ?? ''}`;
    const list = byKey.get(key) ?? [];
    list.push(row);
    byKey.set(key, list);
  }
  const out: RecurringCharge[] = [];
  for (const [key, group] of byKey) {
    if (group.length < 2) continue;
    const [merchant, amount, currency] = key.split('\x00');
    out.push({
      merchant: merchant as string,
      amountMinor: Number(amount),
      currency: currency === '' ? null : (currency as string),
      occurrences: group.map((g) => g.date).sort(),
    });
  }
  return out;
}

export interface RenewalCase {
  merchant: string;
  amountMinor: number;
  renewalDate: string;
  state: 'open' | 'closed';
  closureEvidence: string | null;
}

// A renewal found in an imported statement opens a case.
export function openRenewalCase(charge: RecurringCharge, renewalDate: string): RenewalCase {
  return { merchant: charge.merchant, amountMinor: charge.amountMinor, renewalDate, state: 'open', closureEvidence: null };
}

// An attached provider confirmation closes it.
export function closeRenewalCase(c: RenewalCase, confirmationEvidenceId: string): RenewalCase {
  return { ...c, state: 'closed', closureEvidence: confirmationEvidenceId };
}

// Email silence is not evidence of anything.
export function inactivityProvenBySilence(): boolean {
  return false;
}
