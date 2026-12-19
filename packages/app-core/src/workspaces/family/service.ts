import type { Money, Profile } from '@lifeos/contracts';
import { can } from '@lifeos/core';

// Family (plan §21 #2): goals, contributions, wishlist entries by members,
// visibility by role. Promised money stays separate from received money.

export interface Contribution {
  member: string;
  promised: Money;
  received: Money | null;
  matchedStatementRowId: string | null;
}

export interface FamilyGoal {
  id: string;
  name: string;
  target: Money;
}

// W16: only received money raises available funds.
export function availableFunds(contributions: readonly Contribution[], currency: string): Money {
  let sum = 0;
  for (const c of contributions) {
    if (c.received !== null && c.received.currency === currency) sum += c.received.amountMinor;
  }
  return { amountMinor: sum, currency };
}

export function promisedTotal(contributions: readonly Contribution[], currency: string): Money {
  let sum = 0;
  for (const c of contributions) {
    if (c.promised.currency === currency) sum += c.promised.amountMinor;
  }
  return { amountMinor: sum, currency };
}

// Closes when a contribution is matched to a statement row or owner-confirmed.
export function contributionClosed(c: Contribution, ownerConfirmed: boolean): boolean {
  return c.matchedStatementRowId !== null || ownerConfirmed;
}

export interface WishlistEntry {
  id: string;
  member: string;
  item: string;
  targetPrice: Money | null;
}

// Per-person visibility: members see their own entries and shared goals;
// only roles with view_amounts see amounts.
export function visibleEntries(entries: readonly WishlistEntry[], viewer: Profile): readonly WishlistEntry[] {
  if (can(viewer, 'view_amounts')) return entries;
  return entries.map((e) => ({ ...e, targetPrice: null }));
}
