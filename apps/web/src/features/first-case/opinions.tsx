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

function Column({ name, opinion }: { name: string; opinion: OpinionInput }) {
  if (opinion.status === 'no_history') {
    return (
      <section aria-label={name}>
        <h2>{name}</h2>
        <p>I need more comparable decisions</p>
      </section>
    );
  }
  return (
    <section aria-label={name}>
      <h2>{name}</h2>
      <p>{opinion.stance !== undefined ? STANCE_TAGS[opinion.stance] : 'Not enough evidence'}</p>
      <ul>
        {(opinion.reasons ?? []).slice(0, 3).map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </section>
  );
}

export function Opinions({ mirror, advisor, challenger }: { mirror: OpinionInput; advisor: OpinionInput; challenger: OpinionInput }) {
  return (
    <section>
      <h1>Opinions</h1>
      <div className="opinion-columns">
        <Column name="Mirror" opinion={mirror} />
        <Column name="Advisor" opinion={advisor} />
        <Column name="Challenger" opinion={challenger} />
      </div>
    </section>
  );
}
