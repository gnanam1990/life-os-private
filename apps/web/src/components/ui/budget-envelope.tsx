import { useEffect, useId, useRef, useState } from 'react';
import type { Money } from '@lifeos/core';
import { cn } from './cn.js';
import { displayMoney, Amount } from './amount.js';
import { LEFT_OF_BUDGET, SCENARIO_STATES, type ScenarioState, type StateMeta } from './labels.js';
import { usePrivateDisplay } from '../../private-display.js';

// BudgetEnvelope: the signature moment. One bar per scenario on a shared
// scale around a zero line. Positive remaining draws right of zero, a
// shortfall left of zero. It is the only place where colour is loud, and
// every colour is a fact: the state's fill, a pattern, and a 1px outline in
// the state ink so it reads without colour. The figure and the state word are
// always text. Bars change length with transform: scaleX (never width) over
// --lo-dur-3; with reduced motion they jump.

export interface EnvelopeRow {
  id: string;
  /** Scenario name, e.g. "Replace". */
  name: string;
  /** Remaining after this scenario, from code. null when it cannot be computed. */
  remaining: Money | null;
  state: ScenarioState;
  /** The figure uses a what-if price from the slider. */
  whatIf?: boolean | undefined;
}

export interface BudgetEnvelopeProps {
  rows: readonly EnvelopeRow[];
  /** Accessible name of the list. */
  label?: string | undefined;
  /** Announce new figures politely after the owner pauses (slider, toggles). */
  announceChanges?: boolean | undefined;
  className?: string | undefined;
}

const BAR_H = 24;
const ANNOUNCE_DELAY_MS = 700;

interface Scale {
  zero: number; // percent from the left
  pos: number; // percent width of the positive side
  neg: number; // percent width of the negative side
  posMax: number;
  negMax: number;
}

export function envelopeScale(rows: readonly EnvelopeRow[]): Scale {
  let posMax = 0;
  let negMax = 0;
  for (const r of rows) {
    if (r.remaining === null) continue;
    if (r.remaining.amountMinor > posMax) posMax = r.remaining.amountMinor;
    if (-r.remaining.amountMinor > negMax) negMax = -r.remaining.amountMinor;
  }
  const total = posMax + negMax;
  if (total === 0) return { zero: 0, pos: 100, neg: 0, posMax: 0, negMax: 0 };
  const neg = (negMax / total) * 100;
  return { zero: neg, pos: 100 - neg, neg, posMax, negMax };
}

function rowSpeech(row: EnvelopeRow, hidden: boolean): string {
  const word = SCENARIO_STATES[row.state].word;
  if (row.remaining === null) return `${row.name}, remaining unknown, ${word}`;
  const figure = hidden ? 'Hidden' : displayMoney(row.remaining).replace('\u2212', 'minus ');
  return `${row.name}, remaining ${figure}, ${word}`;
}

function useAnnouncement(rows: readonly EnvelopeRow[], enabled: boolean, hidden: boolean): string {
  const [message, setMessage] = useState('');
  const first = useRef(true);
  const text = rows.map((r) => rowSpeech(r, hidden)).join('. ');
  useEffect(() => {
    if (!enabled) return;
    if (first.current) {
      first.current = false;
      return;
    }
    const timer = setTimeout(() => setMessage(text), ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, enabled]);
  return message;
}

export function BudgetEnvelope({ rows, label = 'Budget envelope', announceChanges = true, className }: BudgetEnvelopeProps) {
  const rawId = useId();
  const uid = `env${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const hidden = usePrivateDisplay();
  const scale = envelopeScale(rows);
  const announcement = useAnnouncement(rows, announceChanges, hidden);

  return (
    // Layout follows the envelope's own width (container query), not the
    // window: in a narrow column the figure sits above the bar. Rows share one
    // grid (subgrid), so every bar has the same track and the same zero line.
    <div className={cn('@container', className)}>
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <defs>
          <pattern id={`${uid}-diagonal`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--lo-state-fits-tight)" strokeWidth="1.5" strokeOpacity="0.55" />
          </pattern>
          <pattern id={`${uid}-crossed`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--lo-card)" strokeWidth="1.5" strokeOpacity="0.6" />
            <line x1="0" y1="0" x2="6" y2="0" stroke="var(--lo-card)" strokeWidth="1.5" strokeOpacity="0.6" />
          </pattern>
        </defs>
      </svg>
      <ul
        aria-label={label}
        className="flex flex-col @2xl:grid @2xl:grid-cols-[minmax(6rem,12rem)_minmax(10rem,1fr)_auto_auto] @2xl:gap-x-4"
      >
        {rows.map((row) => (
          <EnvelopeBarRow key={row.id} row={row} scale={scale} uid={uid} />
        ))}
      </ul>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

function EnvelopeBarRow({ row, scale, uid }: { row: EnvelopeRow; scale: Scale; uid: string }) {
  const meta = SCENARIO_STATES[row.state];
  const Icon = meta.icon;
  return (
    <li
      className={cn(
        'grid items-center gap-x-4 gap-y-2 border-b border-line py-3 last:border-b-0',
        "grid-cols-[minmax(0,1fr)_auto] [grid-template-areas:'name_figure'_'bar_bar'_'state_state']",
        "@2xl:col-span-4 @2xl:min-h-14 @2xl:grid-cols-subgrid @2xl:py-2 @2xl:[grid-template-areas:'name_bar_figure_state']",
      )}
    >
      <span className="truncate text-card-title text-ink [grid-area:name]">{row.name}</span>
      <div className="[grid-area:bar]">
        <Bar row={row} scale={scale} meta={meta} uid={uid} />
      </div>
      <span className="flex flex-col items-end text-right [grid-area:figure]">
        {row.remaining === null ? (
          <span className="text-card-title text-ink-2 @2xl:text-figure">—</span>
        ) : (
          <Amount value={row.remaining} className="text-card-title @2xl:text-figure" />
        )}
        <span className="text-caption text-ink-2">{LEFT_OF_BUDGET}</span>
        {row.whatIf === true ? <span className="text-caption text-ink-3">What-if price</span> : null}
      </span>
      <span className="flex items-center gap-1 text-small text-ink [grid-area:state]">
        <Icon aria-hidden="true" className={cn('size-4 shrink-0', meta.iconClass)} />
        {meta.word}
      </span>
    </li>
  );
}

function Bar({ row, scale, meta, uid }: { row: EnvelopeRow; scale: Scale; meta: StateMeta; uid: string }) {
  const value = row.remaining?.amountMinor ?? null;
  const negative = value !== null && value < 0;
  // Region of the bar's side of zero, in percent of the track.
  const sideStart = negative ? 0 : scale.zero;
  const sideWidth = negative ? scale.neg : scale.pos;
  const sideMax = negative ? scale.negMax : scale.posMax;
  const fraction = value === null ? 1 : sideMax === 0 ? 0 : Math.abs(value) / sideMax;
  const style = {
    transform: `scaleX(${fraction})`,
    transformOrigin: `${scale.zero}% 0`,
    transformBox: 'view-box' as const,
    transition: 'transform var(--lo-dur-3) var(--lo-ease-in-out)',
  };
  const rect = { x: `${sideStart}%`, y: 0.5, width: `${Math.max(sideWidth, 0)}%`, height: BAR_H - 1 };
  const patternFill =
    meta.pattern === 'diagonal' ? `url(#${uid}-diagonal)` : meta.pattern === 'crossed' ? `url(#${uid}-crossed)` : null;
  const clipId = `${uid}-${row.id.replace(/[^a-zA-Z0-9_-]/g, '')}-clip`;

  return (
    <svg aria-hidden="true" width="100%" height={BAR_H} className="block overflow-visible">
      <rect x="0" y="0" width="100%" height={BAR_H} rx="6" fill="var(--lo-raised)" />
      <defs>
        <clipPath id={clipId}>
          <rect {...rect} rx="5" style={style} />
        </clipPath>
      </defs>
      {meta.pattern !== 'dashed-outline' ? (
        <g clipPath={`url(#${clipId})`}>
          <rect {...rect} fill={meta.fill} />
          {patternFill !== null ? <rect {...rect} fill={patternFill} /> : null}
        </g>
      ) : null}
      <rect
        {...rect}
        rx="5"
        fill="none"
        stroke={meta.ink}
        strokeWidth="1"
        strokeDasharray={meta.pattern === 'dashed-outline' ? '4 3' : undefined}
        vectorEffect="non-scaling-stroke"
        style={style}
      />
      <line x1={`${scale.zero}%`} x2={`${scale.zero}%`} y1="-4" y2={BAR_H + 4} stroke="var(--lo-ink)" strokeWidth="1" />
    </svg>
  );
}
