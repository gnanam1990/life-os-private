import type { EvidenceKind } from './schemas.js';

// The DataClient is supplied by the host app through React context. A view
// receives IDs from the generated program and loads its own figures here, so
// every amount on screen comes from code, never from model output.

export interface EvidenceRecord {
  id: string;
  kind: EvidenceKind;
  label: string;
  source: string;
  observedAt?: string;
  quotedText?: string;
}

export interface OptionRecord {
  id: string;
  label: string;
  valid: boolean;
  invalidReason?: string;
}

export interface OfferRecord {
  id: string;
  amountMinor: number;
  currency: string;
  store: string;
  condition: string;
  rating?: number;
  observedAt: string;
  source: string;
  incomplete: boolean;
  excluded: boolean;
  possibleVariantMatch: boolean;
}

export interface RepairShopRecord {
  id: string;
  name: string;
  rating?: number;
  reviewCount?: number;
  distance?: string;
}

export interface ScenarioRecord {
  id: string;
  label: string;
  remainingMinor?: number;
  currency?: string;
  state: string;
  withdrawnReason?: string;
}

export interface TripComponentRecord {
  id: string;
  label: string;
  locked: boolean;
  refundEndDate?: string;
}

export interface WatchRecord {
  id: string;
  subject: string;
  targetMinor: number;
  currency: string;
  state: 'active' | 'paused' | 'stopped' | 'capped';
  trackingSince: string;
  observations: { amountMinor: number; currency: string; observedAt: string }[];
}

export interface TimelineEventRecord {
  id: string;
  date: string;
  label: string;
  evidenceId?: string;
}

export interface DataClient {
  evidence(id: string): Promise<EvidenceRecord | null>;
  caseOptions(caseId: string): Promise<OptionRecord[]>;
  offer(id: string): Promise<OfferRecord | null>;
  repairShop(id: string): Promise<RepairShopRecord | null>;
  scenarios(caseId: string): Promise<ScenarioRecord[]>;
  tripComponents(caseId: string): Promise<TripComponentRecord[]>;
  timelineEvents(caseId: string): Promise<TimelineEventRecord[]>;
  watch(id: string): Promise<WatchRecord | null>;
  excludeOffer(offerId: string, excluded: boolean): Promise<void>;
  refreshLookup(id: string): Promise<void>;
}

/** "32,000.00 INR": whole units grouped in thousands, the same display as the app's amounts. */
export function moneyText(money: { amountMinor: number; currency: string }): string {
  const sign = money.amountMinor < 0 ? '-' : '';
  const absolute = Math.abs(money.amountMinor);
  const whole = String(Math.trunc(absolute / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fraction = absolute % 100;
  return `${sign}${whole}.${String(fraction).padStart(2, '0')} ${money.currency}`;
}
