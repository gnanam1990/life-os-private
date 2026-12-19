// The kit's look for generated components (D-card-sizes, 04-UIUX-SPEC): the same tokens, type
// steps and 4/8/12/16/24 spacing as the fixed cards in apps/web. The web app's Tailwind build reads
// this package (`@source` in tokens.css), so these class names resolve to the same token values.
//
// A generated block always sits inside a fixed card or the canvas, and a card is never put in a
// card: each record is a compact tile (12/16 padding, 13px radius, hairline, no shadow), which is
// the compact card drawn flat, as every card is inside the canvas.

const pressable =
  'inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-pill border border-secondary-border bg-secondary px-4 text-small font-medium whitespace-nowrap text-secondary-ink transition-[background-color,border-color] duration-(--lo-dur-2) ease-out hover:border-secondary-border-hover hover:bg-secondary-hover disabled:pointer-events-none disabled:opacity-40';

export const ui = {
  /** The page frame of a generated screen. */
  screen: 'flex min-w-0 flex-col gap-6',
  screenTitle: 'm-0 text-title-sm text-ink',
  /** Blocks of a screen, 16px apart. */
  stack: 'flex min-w-0 flex-col gap-4',
  /** One record: the compact card, flat. */
  tile: 'lo-card flex min-w-0 flex-col gap-2 rounded-input border border-line bg-card px-4 py-3 text-ink',
  tileTitle: 'm-0 text-card-title text-ink',
  text: 'm-0 text-body text-ink',
  meta: 'm-0 text-small text-ink-2',
  figure: 'figures m-0 text-card-title text-ink',
  /** A list of rows split by hairlines. */
  list: 'm-0 flex list-none flex-col p-0',
  row: 'flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-line py-2 text-small text-ink first:border-t-0 first:pt-0 last:pb-0',
  rowValue: 'figures text-right text-ink',
  /** Label and value pairs. */
  pairs: 'm-0 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 text-small',
  term: 'text-ink-2',
  value: 'figures m-0 text-right text-ink',
  /** A secondary kit button at the small size. */
  button: pressable,
  actions: 'flex flex-wrap items-center gap-2',
  /** A quiet word beside a value: Excluded, Stale, Locked. */
  tag: 'inline-flex h-6 items-center self-start rounded-tag bg-chip px-2 text-caption text-ink-2',
  /** Three columns from tablet width, one on a phone. */
  columns: 'grid min-w-0 grid-cols-1 gap-4 md:grid-cols-3',
  alert: 'flex flex-wrap items-center gap-3 text-small text-ink',
  skeleton: 'h-16 w-full animate-skeleton rounded-input bg-raised',
  /**
   * A group template's record (CardState): the tile; `lo-generated-record` (apps/web tokens.css)
   * gives the plain markup its components write inside it the kit look in one place.
   */
  record: 'lo-card lo-generated-record flex min-w-0 flex-col gap-2 rounded-input border border-line bg-card px-4 py-3 text-small text-ink',
} as const;

/** Marks a kit-styled button so the pre-kit stylesheet leaves it alone. */
export const kitButton = { 'data-kit': '' } as const;
