import type { Money } from '@lifeos/contracts';
import type { DataClient } from '../data-client.js';

// Data loaded by template components. The generated program carries only IDs;
// every value below is returned by host code through this port.

export interface CardMeta {
  stale?: boolean;
  lastGoodAt?: string;
  masked?: boolean;
}

export interface AssetData extends CardMeta {
  brand: string;
  modelNumber: string;
  purchaseDate: string | null;
  evidenceId: string | null;
  confirmed: boolean;
}

export interface DowntimeData extends CardMeta {
  lossPerDay: Money | null;
  low: Money | null;
  base: Money | null;
  high: Money | null;
}

export interface FitCheckData extends CardMeta {
  axes: readonly { axis: string; clearance: number | null; unit: string }[];
}

export interface RenewalData extends CardMeta {
  renewalDate: string;
  price: Money;
  term: string;
  usageEvidence: readonly { id: string; label: string }[];
}

export interface CostTimelineData extends CardMeta {
  horizon: string | null;
  cost: Money | null;
  nextRenewalDate: string;
  term: string;
}

export interface OfficialLinkData extends CardMeta {
  url: string | null;
  linkLabel: string;
}

export interface LedgerMatchData extends CardMeta {
  obligationLabel: string;
  allocations: readonly { id: string; label: string; amount: Money }[];
  candidates: readonly { id: string; label: string; evidenceId: string | null; referenceConfirmed: boolean; repeatedCharge: boolean }[];
}

export interface OpenAmountData extends CardMeta {
  amountDue: Money;
  allocatedCredits: Money;
  openAmount: Money;
  closure: 'open' | 'Verified' | 'Owner-reported' | 'Denied' | 'Withdrawn' | 'Unresolved';
}

export interface FollowUpDraftData extends CardMeta {
  state: 'none' | 'draft' | 'paused' | 'handed_off';
  handedOffDate?: string;
}

export interface ItineraryData extends CardMeta {
  days: readonly { id: string; date: string; label: string; locked: boolean; itemCount: number; conflicts: readonly string[] }[];
  changeHistory: readonly string[];
}

export interface RefundTermsData extends CardMeta {
  terms: string | null;
  refundEndDate: string | null;
  sourceId: string | null;
}

export interface ConflictData extends CardMeta {
  firstCommitment: string;
  firstEvidenceId: string | null;
  secondCommitment: string;
  secondEvidenceId: string | null;
  affected: readonly string[];
  lockedSide: 'first' | 'second' | 'neither';
}

export interface BusyBlocksData extends CardMeta {
  calendarImported: boolean;
  sharedFromAnotherWorkspace: boolean;
  blocks: readonly { id: string; startsAt: string; endsAt: string }[];
}

export interface DiffSummaryData extends CardMeta {
  repositoryChosen: boolean;
  proposal: string;
  evidenceId: string | null;
  changedFiles: readonly string[];
}

export interface ContradictionsData extends CardMeta {
  pairs: readonly { id: string; firstEvidenceId: string; secondEvidenceId: string; label: string }[];
}

export interface ThesisData extends CardMeta {
  thesis: string | null;
  conditions: readonly { id: string; label: string; met: boolean; sourceTime: string | null; evidenceId: string | null }[];
}

export interface CashScenarioData extends CardMeta {
  period: string | null;
  availableCash: Money | null;
  runwayMonths: number | null;
  rows: readonly { id: string; label: string; amount: Money }[];
  outstandingInvoices: readonly { id: string; label: string; amount: Money }[];
}

export interface TemplateDataClient extends DataClient {
  asset(id: string): Promise<AssetData | null>;
  downtime(caseId: string): Promise<DowntimeData | null>;
  fit(caseId: string): Promise<FitCheckData | null>;
  renewal(caseId: string): Promise<RenewalData | null>;
  costTimeline(caseId: string): Promise<CostTimelineData | null>;
  officialLink(evidenceId: string): Promise<OfficialLinkData | null>;
  ledgerMatch(obligationId: string): Promise<LedgerMatchData | null>;
  openAmount(obligationId: string): Promise<OpenAmountData | null>;
  followUpDraft(caseId: string): Promise<FollowUpDraftData | null>;
  itinerary(caseId: string): Promise<ItineraryData | null>;
  refundTerms(componentId: string): Promise<RefundTermsData | null>;
  conflict(caseId: string): Promise<ConflictData | null>;
  busyBlocks(caseId: string): Promise<BusyBlocksData | null>;
  diffSummary(caseId: string): Promise<DiffSummaryData | null>;
  contradictions(caseId: string): Promise<ContradictionsData | null>;
  thesis(caseId: string): Promise<ThesisData | null>;
  cashScenario(caseId: string): Promise<CashScenarioData | null>;
  openFollowUpDraft(caseId: string): Promise<void>;
  moveItineraryDay(caseId: string, dayId: string, direction: 'earlier' | 'later'): Promise<void>;
}
