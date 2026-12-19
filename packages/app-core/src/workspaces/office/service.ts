// Office (plan §21 #7): imported mail and calendar files, reimbursement
// tracker, meeting conflicts. Other roles see free/busy times only (W20).

export interface BusyBlock {
  start: string;
  end: string;
}

export function shareableCalendar(blocks: readonly BusyBlock[]): readonly BusyBlock[] {
  // Titles and attendees were dropped at parse time; what crosses is intervals.
  return blocks.map((b) => ({ start: b.start, end: b.end }));
}

export function meetingsClash(a: BusyBlock, b: BusyBlock): boolean {
  return a.start < b.end && b.start < a.end;
}

export interface Reimbursement {
  id: string;
  claimDate: string;
  amountMinor: number;
  matchedPaymentRowId: string | null;
}

export function reimbursementDue(r: Reimbursement, nowIso: string, waitDays: number): boolean {
  if (r.matchedPaymentRowId !== null) return false;
  return Date.parse(nowIso) - Date.parse(r.claimDate) > waitDays * 86_400_000;
}

export function officeClosure(replyFiled: boolean, paymentMatched: boolean): 'open' | 'closed' {
  return replyFiled || paymentMatched ? 'closed' : 'open';
}
