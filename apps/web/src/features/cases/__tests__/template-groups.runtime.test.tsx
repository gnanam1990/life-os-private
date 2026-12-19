// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Renderer } from '@openuidev/react-lang';
import { DataClientContext } from '@lifeos/openui-lib';
import { GROUP_EXAMPLE_PROGRAMS, type TemplateGroupName } from '../../../../../../packages/openui-lib/src/groups/examples.js';
import { GROUP_RUNTIME_LIBRARIES } from '../../../../../../packages/openui-lib/src/groups/runtime.js';
import { templateDataClient } from './template-data-client.js';

afterEach(cleanup);

const EXPECTED_TEXT: Record<TemplateGroupName, string | RegExp> = {
  repair_or_replace: 'Confirm the model number to continue.',
  buy_or_wait: /Washer W100/,
  renew_or_cancel: /Renews on 2027-01-01/,
  recover_money: 'Obligation',
  book_or_hold: 'Flight day',
  resolve_conflict: 'First commitment',
  review_judgement: 'Proposal text',
};

describe('template group runtime libraries', () => {
  it('renders every example program through its derived library', async () => {
    for (const name of Object.keys(GROUP_EXAMPLE_PROGRAMS) as TemplateGroupName[]) {
      render(
        <DataClientContext.Provider value={templateDataClient()}>
          <Renderer library={GROUP_RUNTIME_LIBRARIES[name] as never} response={GROUP_EXAMPLE_PROGRAMS[name]} />
        </DataClientContext.Provider>,
      );
      expect(await screen.findByText(EXPECTED_TEXT[name]), name).toBeTruthy();
      cleanup();
    }
  });

  it('refund deadlines use future and past wording', async () => {
    const futureClient = {
      ...templateDataClient(),
      async refundTerms() {
        return { terms: 'Refundable before departure', refundEndDate: '2999-01-01', sourceId: null };
      },
    };
    render(
      <DataClientContext.Provider value={futureClient}>
        <Renderer library={GROUP_RUNTIME_LIBRARIES.book_or_hold as never} response={GROUP_EXAMPLE_PROGRAMS.book_or_hold} />
      </DataClientContext.Provider>,
    );
    expect(await screen.findByText('Refund ends on 2999-01-01')).toBeTruthy();
    cleanup();

    const pastClient = {
      ...templateDataClient(),
      async refundTerms() {
        return { terms: 'Refundable before departure', refundEndDate: '2000-01-01', sourceId: null };
      },
    };
    render(
      <DataClientContext.Provider value={pastClient}>
        <Renderer library={GROUP_RUNTIME_LIBRARIES.book_or_hold as never} response={GROUP_EXAMPLE_PROGRAMS.book_or_hold} />
      </DataClientContext.Provider>,
    );
    expect(await screen.findByText('Refund ended on 2000-01-01')).toBeTruthy();
  });
});
