// ValueLabel: the word of one value label plus its icon. The word is always
// visible; there is no icon-only form.

export type LabelKind = 'observed' | 'owner-entered' | 'estimated' | 'missing' | 'stale';

const ICONS: Record<LabelKind, string> = {
  observed: '\u25CF', // filled circle
  'owner-entered': '\u270E', // pencil
  estimated: '\u2248', // almost equal
  missing: '\u25CB', // empty circle
  stale: '\u23F1', // stopwatch
};

const WORDS: Record<LabelKind, string> = {
  observed: 'observed',
  'owner-entered': 'owner-entered',
  estimated: 'estimated',
  missing: 'missing',
  stale: 'stale',
};

export function ValueLabel({ label, time, evidenceId }: { label: LabelKind; time?: string; evidenceId?: string }) {
  const word = WORDS[label];
  return (
    <span data-testid={`value-label-${label}`} className={`lo-label lo-label-${label}`} data-evidence-id={evidenceId}>
      <span role="img" aria-hidden="true">
        {ICONS[label]}
      </span>{' '}
      {word}
      {time !== undefined ? `, ${time}` : ''}
    </span>
  );
}
