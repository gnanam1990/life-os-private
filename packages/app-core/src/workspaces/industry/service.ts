import type { Money } from '@lifeos/contracts';
import { downtimeCost, fitCheck, type DowntimeCost, type FitAxis, type FitResult } from '@lifeos/core';

// Industry (plan §21 #9): downtime low/base/high from the operator's daily
// figure, numeric fit check, a sign-off record. The app never commands a
// machine — no actuation path exists.

export function downtimeEstimate(lossPerDay: Money, days: { low: number; base: number; high: number }): DowntimeCost {
  return downtimeCost(lossPerDay, days);
}

export function partFit(axes: readonly FitAxis[]): FitResult {
  return fitCheck(axes);
}

export interface SignOff {
  reviewer: string;
  mountingChecked: boolean;
  voltageChecked: boolean;
  capacityChecked: boolean;
  certificationChecked: boolean;
  at: string;
}

export function signOffComplete(s: SignOff): boolean {
  return s.mountingChecked && s.voltageChecked && s.capacityChecked && s.certificationChecked;
}

export function industryClosure(signOff: SignOff | null): 'open' | 'closed' {
  return signOff !== null && signOffComplete(signOff) ? 'closed' : 'open';
}

export function actuationAvailable(): boolean {
  return false;
}
