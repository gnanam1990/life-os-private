import type { ReactNode } from 'react';
import { defineComponent } from '@openuidev/react-lang';
import type { ComponentRenderProps } from '@openuidev/lang-core';
import { BusyBlocksProps, ConflictCardProps } from '../props.js';
import { CardState, useCardData, useOpenEvidence } from './shared.js';

type In<P> = ComponentRenderProps<P, ReactNode>;

export const ConflictCard = defineComponent({
  name: 'ConflictCard',
  props: ConflictCardProps,
  description: 'Two commitments in conflict, who is affected, and which side is locked.',
  component: (input: In<{ caseId: string }>) => {
    const result = useCardData((client) => client.conflict(input.props.caseId));
    const openEvidence = useOpenEvidence();
    return (
      <CardState result={result} empty="No conflict data yet." label="Conflict">
        {(data) => (
          <div>
            <section>
              <h3>{data.firstCommitment}</h3>
              {data.lockedSide === 'first' ? <p>Locked</p> : null}
              {data.firstEvidenceId !== null ? (
                <button type="button" onClick={() => openEvidence(data.firstEvidenceId ?? '')}>Open first source</button>
              ) : null}
            </section>
            <section>
              <h3>{data.secondCommitment}</h3>
              {data.lockedSide === 'second' ? <p>Locked</p> : null}
              {data.secondEvidenceId !== null ? (
                <button type="button" onClick={() => openEvidence(data.secondEvidenceId ?? '')}>Open second source</button>
              ) : null}
            </section>
            <p>Affected: {data.affected.length === 0 ? 'none recorded' : data.affected.join(', ')}</p>
          </div>
        )}
      </CardState>
    );
  },
});

export const BusyBlocks = defineComponent({
  name: 'BusyBlocks',
  props: BusyBlocksProps,
  description: 'Busy intervals only, never titles or attendees shared from another workspace.',
  component: (input: In<{ caseId: string }>) => {
    const result = useCardData((client) => client.busyBlocks(input.props.caseId));
    return (
      <CardState result={result} empty="No busy intervals yet." label="Busy blocks">
        {(data) => {
          if (!data.calendarImported) return <p>Import a calendar file to see busy times.</p>;
          return (
            <div>
              {data.sharedFromAnotherWorkspace ? <p>Busy times only. Titles and attendees are not shared.</p> : null}
              <ul>
                {data.blocks.map((block) => (
                  <li key={block.id}>{block.startsAt} to {block.endsAt}</li>
                ))}
              </ul>
            </div>
          );
        }}
      </CardState>
    );
  },
});
