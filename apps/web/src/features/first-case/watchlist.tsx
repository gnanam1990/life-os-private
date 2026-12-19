import type { Money } from '@lifeos/contracts';
import { displayMoney } from '../../components/ui/amount.js';

export interface WatchObservation {
  amount: Money;
  observedAt: string;
}

export interface WatchRow {
  id: string;
  subject: string;
  state: 'active' | 'paused' | 'stopped';
  target: Money;
  /** True when the owner edited the threshold: the crossing is a manual change. */
  targetEditedByOwner?: boolean;
  latestObservation: Money | null;
  trackingSince: string;
  observations: readonly WatchObservation[];
  spentTotal: Money;
}

export interface WatchlistProps {
  watches: readonly WatchRow[];
  /** Remaining envelope for the replace scenario; negative means a shortfall. */
  replaceRemaining: Money | null;
  today?: string;
}

export function Watchlist({ watches, replaceRemaining, today }: WatchlistProps) {
  if (watches.length === 0) {
    return (
      <section>
        <h1>Watchlist</h1>
        <p>No watches yet. Set one from a case.</p>
      </section>
    );
  }
  const now = today ?? new Date().toISOString().slice(0, 10);
  return (
    <section>
      <h1>Watchlist</h1>
      {watches.map((w) => {
        const met = w.latestObservation !== null && w.latestObservation.amountMinor <= w.target.amountMinor;
        return (
          <section key={w.id} aria-label={w.subject}>
            <h2>{w.subject}</h2>
            {w.trackingSince === now && <p>tracking since today</p>}
            {met && (
              <p>
                Target met — {displayMoney(w.latestObservation!)}
                {replaceRemaining !== null &&
                  replaceRemaining.amountMinor < 0 &&
                  ` — replacing is short by ${displayMoney({ amountMinor: -replaceRemaining.amountMinor, currency: replaceRemaining.currency })}.`}
              </p>
            )}
            {w.targetEditedByOwner === true && <span>Manual change</span>}
            <p>Target: {displayMoney(w.target)}</p>
            <p>Spent on checks: {displayMoney(w.spentTotal)}</p>
            <ul>
              {w.observations.map((o) => (
                <li key={o.observedAt}>
                  {displayMoney(o.amount)} at {o.observedAt}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </section>
  );
}
