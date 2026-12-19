import { CircleDashedIcon } from '@phosphor-icons/react';
import { Chip } from '../../components/ui/chip.js';

export interface OpinionInput {
  stance?: 'repair' | 'replace' | 'wait' | 'question' | 'insufficient_history';
  reasons?: readonly string[];
  /** Mirror-only: no comparable decisions yet. */
  status?: 'no_history';
}

const STANCE_TAGS: Record<string, string> = {
  repair: 'Repair',
  replace: 'Replace',
  wait: 'Wait',
  question: 'Question',
  insufficient_history: 'I need more comparable decisions',
};

/** A reason as a sentence: the engine writes them lower-case. */
function sentence(text: string): string {
  return text.length === 0 ? text : `${text[0]?.toUpperCase() ?? ''}${text.slice(1)}`;
}

function Column({ name, opinion }: { name: string; opinion: OpinionInput }) {
  const quiet = opinion.status === 'no_history' || opinion.stance === undefined;
  const tag = opinion.status === 'no_history' ? 'I need more comparable decisions' : opinion.stance !== undefined ? STANCE_TAGS[opinion.stance] : 'Not enough evidence';
  const reasons = opinion.status === 'no_history' ? [] : (opinion.reasons ?? []).slice(0, 3);
  return (
    <section aria-label={name} className="m-0 flex min-w-0 flex-col gap-3 rounded-input border border-line bg-card p-4">
      <h2 className="m-0 text-card-title text-ink">{name}</h2>
      <p className="m-0">
        <Chip className={quiet ? 'text-ink-2' : undefined} icon={quiet ? <CircleDashedIcon aria-hidden="true" className="text-ink-2" /> : undefined}>
          {tag}
        </Chip>
      </p>
      {reasons.length > 0 ? (
        <ul className="m-0 flex list-disc flex-col gap-1 pl-6 text-small text-ink-2">
          {reasons.map((r) => (
            <li key={r}>{sentence(r)}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function Opinions({ mirror, advisor, challenger }: { mirror: OpinionInput; advisor: OpinionInput; challenger: OpinionInput }) {
  return (
    <section>
      <h1>Opinions</h1>
      <div className="opinion-columns grid grid-cols-1 gap-3 @lg:grid-cols-3">
        <Column name="Mirror" opinion={mirror} />
        <Column name="Advisor" opinion={advisor} />
        <Column name="Challenger" opinion={challenger} />
      </div>
    </section>
  );
}
