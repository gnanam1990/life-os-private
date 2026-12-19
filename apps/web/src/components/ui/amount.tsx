import type { ReactNode } from 'react';
import { formatMoney, type Money } from '@lifeos/core';
import { cn } from './cn.js';
import { Masked } from './masked.js';
import { ValueLabel, type ValueLabelProps } from './value-label.js';

// Amounts. The page formats nothing: the string comes from `formatMoney` in
// the core. Two display changes are made here: a shortfall shows the true minus sign (U+2212)
// instead of a hyphen, and the whole units are grouped in thousands (18,000.00). Figures are tabular and never
// animate: a new value replaces the old one in a single frame.

/** formatMoney with the true minus sign and thousands grouping, for display. */
export function displayMoney(m: Money): string {
  return formatMoney(m)
    .replace(/^-/, '\u2212')
    .replace(/\d+/, (whole) => whole.replace(/\B(?=(\d{3})+(?!\d))/g, ','));
}

/**
 * Minor units as the whole-unit figure a person types, grouped in thousands and without the
 * currency: 3200000 gives "32,000" and 3200050 gives "32,000.50". For number fields only;
 * a shown amount uses displayMoney.
 */
export function majorUnitsText(amountMinor: number): string {
  const [figure = ''] = displayMoney({ amountMinor, currency: '' }).split(' ');
  return figure.endsWith('.00') ? figure.slice(0, -3) : figure;
}

export interface AmountProps {
  value: Money;
  size?: 'figure' | 'card' | 'body' | 'small' | undefined;
  /** Show the word "Shortfall" after a negative amount. */
  shortfallWord?: boolean | undefined;
  className?: string | undefined;
}

const SIZE: Record<NonNullable<AmountProps['size']>, string> = {
  figure: 'text-figure',
  card: 'text-card-title',
  body: 'text-body',
  small: 'text-small',
};

export function Amount({ value, size = 'body', shortfallWord = false, className }: AmountProps) {
  const negative = value.amountMinor < 0;
  return (
    <span className={cn('figures whitespace-nowrap text-ink', SIZE[size], className)}>
      <Masked>{displayMoney(value)}</Masked>
      {negative && shortfallWord ? <span className="ml-2 text-small text-ink-2">Shortfall</span> : null}
    </span>
  );
}

export interface StatProps {
  /** What the figure is ("Remaining", "Open amount"). */
  label: string;
  value: Money | null;
  /** Provenance of the figure; required, every value shows its label. */
  provenance: Omit<ValueLabelProps, 'className'>;
  /** Optional line under the figure, e.g. "of 1,200.00 INR budget". */
  note?: ReactNode | undefined;
  className?: string | undefined;
}

/** One key figure with its label word and provenance. No sparkline, no icon tile. */
export function Stat({ label, value, provenance, note, className }: StatProps) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <span className="text-small text-ink-2">{label}</span>
      {value === null ? (
        <span className="text-figure text-ink-2">—</span>
      ) : (
        <Amount value={value} size="figure" shortfallWord />
      )}
      <ValueLabel {...provenance} />
      {note !== undefined ? <span className="text-small text-ink-3">{note}</span> : null}
    </div>
  );
}
