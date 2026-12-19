// The standard view: a fixed layout of any case, shown when a generated screen
// is unavailable. It is never generated and never blank.

import { usePrivateDisplay } from '../private-display.js';

export interface StandardCase {
  title: string;
  options: { id: string; label: string; valid: boolean }[];
  waitingConsequence?: string;
  nextAction?: string;
}

export function StandardView({ caseData }: { caseData?: StandardCase }) {
  const privateDisplay = usePrivateDisplay();
  const data: StandardCase = caseData ?? { title: 'Case', options: [] };
  return (
    <div aria-label="Standard view">
      <p>
        <strong>Standard view</strong>
      </p>
      <h2>{privateDisplay ? '\u2022\u2022\u2022' : data.title}</h2>
      {data.options.length > 0 ? (
        <ul>
          {data.options.map((o) => (
            <li key={o.id}>
              {o.label}
              {!o.valid ? ' (no longer valid)' : ''}
            </li>
          ))}
        </ul>
      ) : (
        <p>No options computed yet.</p>
      )}
      {data.waitingConsequence !== undefined ? <p>Waiting: {data.waitingConsequence}</p> : null}
      {data.nextAction !== undefined ? <p>Next: {data.nextAction}</p> : null}
    </div>
  );
}
