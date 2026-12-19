// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

  it('refund deadlines use the owner local calendar date', async () => {
    const originalTimezone = process.env.TZ;
    process.env.TZ = 'Asia/Kolkata';
    const now = vi.spyOn(Date, 'now').mockReturnValue(new Date('2026-12-19T20:30:00Z').getTime());
    try {
      const client = {
        ...templateDataClient(),
        async refundTerms() {
          return { terms: 'Refundable before departure', refundEndDate: '2026-12-19', sourceId: null };
        },
      };
      render(
        <DataClientContext.Provider value={client}>
          <Renderer library={GROUP_RUNTIME_LIBRARIES.book_or_hold as never} response={GROUP_EXAMPLE_PROGRAMS.book_or_hold} />
        </DataClientContext.Provider>,
      );
      expect(await screen.findByText('Refund ended on 2026-12-19')).toBeTruthy();
    } finally {
      now.mockRestore();
      if (originalTimezone === undefined) delete process.env.TZ;
      else process.env.TZ = originalTimezone;
    }
  });

  it('official links do not bypass the evidence action boundary', async () => {
    render(
      <DataClientContext.Provider value={templateDataClient()}>
        <Renderer library={GROUP_RUNTIME_LIBRARIES.renew_or_cancel as never} response={GROUP_EXAMPLE_PROGRAMS.renew_or_cancel} />
      </DataClientContext.Provider>,
    );
    expect(await screen.findByText(/Official cancellation terms/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Official terms' })).toBeNull();
  });
});
