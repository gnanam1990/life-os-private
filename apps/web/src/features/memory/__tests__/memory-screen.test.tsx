// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Episode } from '@lifeos/contracts';
import type { Transport } from '../../../transport.js';
import { MemoryScreen } from '../memory-screen.js';

afterEach(cleanup);

function envelope(data: unknown) {
  return { success: true, data, error: null, meta: {} };
}

const EPISODE_ID = `ep_${'1'.repeat(26)}`;

function episode(overrides: Partial<Episode> = {}): Episode {
  return {
    id: EPISODE_ID,
    caseId: `case_${'2'.repeat(26)}`,
    alternatives: ['repair', 'replace'],
    firstChoice: 'repair',
    finalChoice: 'replace',
    changeReason: 'the repair quote rose',
    expectedOutcome: 'the washer works for another year',
    observedOutcome: null,
    reviewDate: '2026-12-20',
    permissions: { retrieval: true, evaluation: true, training: false, export: false, action_evidence: false },
    eligible: true,
    revokedAt: null,
    vaultId: `vault_${'3'.repeat(26)}`,
    workspaceId: `ws_${'4'.repeat(26)}`,
    revision: 1,
    createdAt: '2026-12-19T09:00:00Z',
    updatedAt: '2026-12-19T09:00:00Z',
    ...overrides,
  };
}

interface RecordedCall {
  path: string;
  body: unknown;
}

function memoryTransport(episodes: readonly Episode[], options: { failGet?: boolean; hang?: boolean; envelopeFailPost?: boolean; cases?: readonly unknown[] } = {}) {
  const patches: RecordedCall[] = [];
  const posts: RecordedCall[] = [];
  const transport: Transport = {
    async get(path: string) {
      if (options.hang === true) return new Promise(() => {});
      if (options.failGet === true) return { ok: false as const, error: 'network' };
      if (path === '/v1/memory/episodes') return { ok: true as const, value: envelope([...episodes]) };
      if (path === '/v1/cases' && options.cases !== undefined) return { ok: true as const, value: envelope({ cases: [...options.cases], countsByState: {} }) };
      return { ok: true as const, value: envelope(null) };
    },
    async patch(path: string, body: unknown) {
      patches.push({ path, body });
      const current = episodes.find((ep) => path.endsWith(ep.id));
      return { ok: true as const, value: envelope({ ...current, ...(body as object), revision: 2 }) };
    },
    async post(path: string, body: unknown) {
      posts.push({ path, body });
      if (options.envelopeFailPost === true) {
        return { ok: true as const, value: { success: false, data: null, error: { code: 'NOT_FOUND', message: 'missing', fields: {} }, meta: {} } };
      }
      return {
        ok: true as const,
        value: envelope({ episodeId: EPISODE_ID, indexesRemoved: ['idx_1'], adapterRecordsTainted: [], retrievalBlocked: true }),
      };
    },
    async put() {
      return { ok: true as const, value: envelope({}) };
    },
  };
  return { transport, patches, posts };
}

async function expectAxeClean(container: HTMLElement) {
  const results = await axe.run(container);
  expect(results.violations, JSON.stringify(results.violations)).toEqual([]);
}

describe('Memory screen', () => {
  it('labels an episode with its case title, not a generic "a decision"', async () => {
    const { transport } = memoryTransport([episode({ alternatives: [] })], {
      cases: [{ id: `case_${'2'.repeat(26)}`, objective: 'Fix the leaking kitchen tap. It drips all night.' }],
    });
    render(<MemoryScreen transport={transport} now="2026-12-19T12:00:00Z" />);

    expect(await screen.findByRole('heading', { name: 'Fix the leaking kitchen tap' })).toBeTruthy();
    expect(screen.queryByText(/a decision/)).toBeNull();
  });

  it('forgetting an episode removes it from the next Mirror result at once', async () => {
    const { transport, posts } = memoryTransport([episode()]);
    render(<MemoryScreen transport={transport} now="2026-12-19T12:00:00Z" />);

    expect(await screen.findByText('Based on 1 of your past decisions.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Forget' }));
    expect(screen.getByText('Forget this episode? It is removed from retrieval now. This cannot be undone.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Forget this episode' }));

    expect(await screen.findByText('Forgotten. It will not be used again.')).toBeTruthy();
    expect(posts).toEqual([{ path: `/v1/episodes/${EPISODE_ID}/revoke`, body: { permissions: ['retrieval'] } }]);
    expect(screen.queryByText('Based on 1 of your past decisions.')).toBeNull();
    expect(screen.getByText('I need more comparable decisions')).toBeTruthy();
    expect(screen.getByText(/idx_1/)).toBeTruthy();
  });

  it('does not count an unfinished episode as Mirror history', async () => {
    const { transport } = memoryTransport([episode({ finalChoice: null })]);
    render(<MemoryScreen transport={transport} now="2026-12-19T12:00:00Z" />);

    expect(await screen.findByText('I need more comparable decisions')).toBeTruthy();
    expect(screen.queryByText('Based on 1 of your past decisions.')).toBeNull();
  });

  it('does not forget locally when the revoke response envelope fails', async () => {
    const { transport } = memoryTransport([episode()], { envelopeFailPost: true });
    render(<MemoryScreen transport={transport} now="2026-12-19T12:00:00Z" />);

    expect(await screen.findByText('Based on 1 of your past decisions.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Forget' }));
    fireEvent.click(screen.getByRole('button', { name: 'Forget this episode' }));

    expect(await screen.findByText('The episode could not be forgotten. Try again.')).toBeTruthy();
    expect(screen.getByText('Based on 1 of your past decisions.')).toBeTruthy();
    expect(screen.queryByText('Forgotten. It will not be used again.')).toBeNull();
  });

  it('lists permission switches separately and saves one use without changing the others', async () => {
    const { transport, patches } = memoryTransport([episode()]);
    render(<MemoryScreen transport={transport} now="2026-12-19T12:00:00Z" />);

    expect(await screen.findByText('No personal model is trained by this version. This permission is only recorded.')).toBeTruthy();
    for (const name of ['Retrieval', 'Evaluation', 'Training', 'Export', 'Action evidence']) {
      expect(screen.getByRole('switch', { name })).toBeTruthy();
    }
    fireEvent.click(screen.getByRole('switch', { name: 'Training' }));

    await waitFor(() => expect(patches.length).toBe(1));
    expect(patches[0]?.path).toBe(`/v1/memory/episodes/${EPISODE_ID}`);
    expect(patches[0]?.body).toEqual({
      permissions: { retrieval: true, evaluation: true, training: true, export: false, action_evidence: false },
    });
  });

  it('keeps an unsaved correction when a permission change saves', async () => {
    const { transport, patches } = memoryTransport([episode()]);
    render(<MemoryScreen transport={transport} now="2026-12-19T12:00:00Z" />);

    const field = await screen.findByLabelText('Observed outcome');
    fireEvent.change(field, { target: { value: 'draft outcome' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Training' }));
    await waitFor(() => expect(patches.length).toBe(1));

    expect((screen.getByLabelText('Observed outcome') as HTMLTextAreaElement).value).toBe('draft outcome');
  });

  it('corrects an outcome through the memory route and shows the corrected value', async () => {
    const { transport, patches } = memoryTransport([episode()]);
    render(<MemoryScreen transport={transport} now="2026-12-19T12:00:00Z" />);

    const field = await screen.findByLabelText('Observed outcome');
    fireEvent.change(field, { target: { value: 'working since replacement' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save correction' }));

    await waitFor(() => expect(patches.length).toBe(1));
    expect(patches[0]?.body).toEqual({ observedOutcome: 'working since replacement' });
    expect((await screen.findAllByText('working since replacement')).length).toBeGreaterThan(0);
  });

  it('exports only when the export permission is on', async () => {
    const createObjectURL = vi.fn(() => 'blob:memory-export');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true });
    const allowed = memoryTransport([episode({ permissions: { retrieval: true, evaluation: true, training: false, export: true, action_evidence: false } })]);
    const { container } = render(<MemoryScreen transport={allowed.transport} now="2026-12-19T12:00:00Z" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Export' }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    cleanup();

    const denied = memoryTransport([episode()]);
    render(<MemoryScreen transport={denied.transport} now="2026-12-19T12:00:00Z" />);
    const exportButton = await screen.findByRole('button', { name: 'Export' });
    expect(exportButton).toHaveProperty('disabled', true);
    expect(screen.getByText('Turn on Export first.')).toBeTruthy();
    expect(container).toBeTruthy();
  });

  it('shows superseded facts, the weekly review prompt and why the episode can be used', async () => {
    const { transport } = memoryTransport([episode({ reviewDate: '2026-12-19' })]);
    render(<MemoryScreen transport={transport} now="2026-12-19T12:00:00Z" />);

    expect(await screen.findByText('Superseded facts')).toBeTruthy();
    expect(screen.getByText(/First choice “repair” superseded by final choice “replace”/)).toBeTruthy();
    expect(screen.getByText('What happened? Record the outcome.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Why this suggestion' }));
    expect(screen.getByText(/Retrieval is on/)).toBeTruthy();
    expect(screen.getAllByText(/the repair quote rose/).length).toBeGreaterThan(0);
    expect(screen.getByText('Never used for learning: health data, credentials, children\'s records, identity documents.')).toBeTruthy();
  });

  it('does not prompt for the weekly review before the review date arrives', async () => {
    const { transport } = memoryTransport([episode()]);
    render(<MemoryScreen transport={transport} now="2026-12-19T12:00:00Z" />);

    expect(await screen.findByText('Superseded facts')).toBeTruthy();
    expect(screen.queryByText('What happened? Record the outcome.')).toBeNull();
    expect(screen.getByText('Next review: 2026-12-20')).toBeTruthy();
  });

  it('does not prompt for the weekly review after the outcome is recorded', async () => {
    const { transport } = memoryTransport([episode({ reviewDate: '2026-12-19', observedOutcome: 'working since replacement' })]);
    render(<MemoryScreen transport={transport} now="2026-12-19T12:00:00Z" />);

    expect(await screen.findByText('Superseded facts')).toBeTruthy();
    expect(screen.queryByText('What happened? Record the outcome.')).toBeNull();
  });

  it('has empty, loading, error and success states and each passes axe', async () => {
    const empty = memoryTransport([]);
    const emptyRender = render(<MemoryScreen transport={empty.transport} now="2026-12-19T12:00:00Z" />);
    expect(await screen.findByText('Nothing is remembered yet. A confirmed decision can become a memory, with your permission.')).toBeTruthy();
    await expectAxeClean(emptyRender.container);
    cleanup();

    const loading = memoryTransport([], { hang: true });
    const loadingRender = render(<MemoryScreen transport={loading.transport} now="2026-12-19T12:00:00Z" />);
    expect(await screen.findByText('Loading memory')).toBeTruthy();
    await expectAxeClean(loadingRender.container);
    cleanup();

    const failed = memoryTransport([], { failGet: true });
    const errorRender = render(<MemoryScreen transport={failed.transport} now="2026-12-19T12:00:00Z" />);
    expect(await screen.findByText('Could not load memory. Your data is still on this device.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    await expectAxeClean(errorRender.container);
    cleanup();

    const success = memoryTransport([episode()]);
    const successRender = render(<MemoryScreen transport={success.transport} now="2026-12-19T12:00:00Z" />);
    expect(await screen.findByText('Superseded facts')).toBeTruthy();
    await expectAxeClean(successRender.container);
  });
});
