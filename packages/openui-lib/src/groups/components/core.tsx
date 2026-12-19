import type { ReactNode } from 'react';
import { defineComponent } from '@openuidev/react-lang';
import type { ComponentRenderProps } from '@openuidev/lang-core';
import { TemplateOpinionProps } from '../props.js';

type In<P> = ComponentRenderProps<P, ReactNode>;

export const TemplateOpinion = defineComponent({
  name: 'Opinion',
  props: TemplateOpinionProps,
  description: 'One opinion with its coded stance, reason labels and evidence IDs.',
  component: (input: In<{ stance: string; reasons: string[]; evidenceIds: string[] }>) => (
    <article data-stance={input.props.stance}>
      <p>{input.props.stance}</p>
      <ul>
        {input.props.reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
    </article>
  ),
});
