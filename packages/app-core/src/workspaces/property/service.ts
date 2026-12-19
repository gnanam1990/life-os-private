import type { Money } from '@lifeos/contracts';

// Property (plan §21 #12): rent ledger, repair case, draft notice. No
// automated legal notices and no judgments about tenants.

export interface RentEntry {
  month: string;
  due: Money;
  received: Money | null;
  matchedStatementRowId: string | null;
}

export function rentOpen(entry: RentEntry): number {
  return entry.due.amountMinor - (entry.received?.amountMinor ?? 0);
}

export function propertyClosure(rentMatched: boolean, noticeHandedToOwner: boolean): 'open' | 'closed' {
  return rentMatched || noticeHandedToOwner ? 'closed' : 'open';
}

export function automatedLegalNoticeAvailable(): boolean {
  return false;
}
