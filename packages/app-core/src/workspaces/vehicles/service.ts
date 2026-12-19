import type { Money, Result } from '@lifeos/contracts';
import { runningCostPerDistance } from '@lifeos/core';

// Vehicles (plan §21 #13): running cost, service comparison, reminders.
// Confirm the actual mileage and the provider's terms.

export function vehicleRunningCost(fuel: Money, service: Money, insurance: Money, odometerDistance: number): Result<{ perUnit: number; currency: string }, 'CURRENCY_MISMATCH' | 'ZERO_DISTANCE'> {
  return runningCostPerDistance(fuel, service, insurance, odometerDistance);
}

export function serviceDue(nextServiceAt: string, nowIso: string): boolean {
  return nowIso.slice(0, 10) >= nextServiceAt.slice(0, 10);
}

export function insuranceExpiring(expiryDate: string, nowIso: string, windowDays: number): boolean {
  const diffMs = Date.parse(expiryDate) - Date.parse(nowIso);
  return diffMs >= 0 && diffMs <= windowDays * 86_400_000;
}

export function vehiclesClosure(serviceInvoiceAttached: boolean): 'open' | 'closed' {
  return serviceInvoiceAttached ? 'closed' : 'open';
}
