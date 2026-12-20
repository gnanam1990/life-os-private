// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../app.js';
import { ValueLabel } from '../components/value-label.js';
import type { Transport } from '../transport.js';

afterEach(cleanup);

function envelope(data: unknown) {
  return { success: true, data, error: null, meta: {} };
}

const CASE_FIXTURE = {
  id: `case_${'1'.repeat(26)}`,
  workspaceId: `ws_${'2'.repeat(26)}`,
  template: 'repair_or_replace',
  state: 'open',
  objective: 'Repair or replace the washer',
  currency: 'INR',
  lockedItemIds: [],
  missing: [],
  vaultId: `vault_${'3'.repeat(26)}`,
  revision: 1,
  createdAt: '2026-12-19T09:00:00Z',
  updatedAt: '2026-12-19T09:00:00Z',
};

function fakeTransport(overrides: Record<string, unknown> = {}): Transport {
  const data: Record<string, unknown> = {
    '/v1/health': { ok: true },
    '/v1/receipts': envelope([
      {
        id: 'call_1',
        destination: 'monid',
        provider: 'monid',
        endpoint: '/v1/lookup',
        fieldsSent: ['query', 'market'],
        notSent: ['envelope', 'names'],
        at: '2026-12-19T10:00:00Z',
        latencyMs: 320,
        billedCostUsd: 0.02,
        status: 'ok',
      },
    ]),
    '/v1/cases': envelope({ cases: [], countsByState: {} }),
    ...overrides,
  };
  return {
    async get(path: string) {
      return { ok: true as const, value: data[path] ?? null };
    },
    async put() {
      return { ok: true as const, value: {} };
    },
    async post() {
      return { ok: true as const, value: {} };
    },
    async patch() {
      return { ok: true as const, value: {} };
    },
  };
}

const CASE_WITH_AMOUNTS = { '/v1/cases': envelope({ cases: [CASE_FIXTURE], countsByState: { open: 1 } }) };

describe('Today', () => {
  it('empty state reads "No open decisions. Add one."', async () => {
    render(<App transport={fakeTransport()} />);
    expect(await screen.findByText('No open decisions. Add one.', {}, { timeout: 5000 })).toBeTruthy();
  });

  it('private display renders Today without leaking amounts or names (T26)', async () => {
    render(<App transport={fakeTransport(CASE_WITH_AMOUNTS)} initialView="today" privateDisplay={true} />);
    // The typed case title is masked too (04-UIUX-SPEC 12.1): the row shows the mask, not the text.
    await screen.findAllByText('Hidden');
    expect(document.body.textContent).not.toContain('Repair or replace the washer');
    const main = screen.getByRole('main');
    expect(main.querySelector('[data-testid="row-amount"]')).toBeNull();
    expect(main.querySelector('[data-testid="row-owner"]')).toBeNull();
  });

  it('a waiting case appears under Waiting with its last change time', async () => {
    render(
      <App
        initialView="today"
        transport={fakeTransport({
          '/v1/cases': envelope({
            cases: [{ ...CASE_FIXTURE, state: 'waiting', objective: 'Refund for the mixer', updatedAt: '2026-12-18T19:00:00Z' }],
            countsByState: { waiting: 1 },
          }),
        })}
      />,
    );
    expect(await screen.findByText('Refund for the mixer')).toBeTruthy();
    // Shown as a relative time; the exact instant stays on the element.
    expect(document.querySelector('time[datetime="2026-12-18T19:00:00Z"]')).not.toBeNull();
  });
});

describe('ValueLabel', () => {
  it('renders text and an icon for all five labels', () => {
    const labels = ['observed', 'owner-entered', 'estimated', 'missing', 'stale'] as const;
    render(
      <div>
        {labels.map((l) => (
          <ValueLabel key={l} label={l} />
        ))}
      </div>,
    );
    for (const l of labels) {
      const el = screen.getByTestId(`value-label-${l}`);
      expect(el.textContent).toContain(l);
      expect(within(el).getByRole('img', { hidden: true })).toBeTruthy();
    }
  });
});

describe('Receipt', () => {
  it('lists one row per outside call and a not-sent list', async () => {
    render(<App transport={fakeTransport()} initialView="receipt" />);
    await screen.findByText('/v1/lookup');
    expect(screen.getByText('Not sent')).toBeTruthy();
    expect(screen.getAllByText('envelope').length).toBeGreaterThan(0);
  });

  // QA 0.1.0: a call with no bill (the local model) showed the private-display dots.
  it('a call with no billed cost says so instead of showing the mask', async () => {
    const free = { id: 'call_2', destination: 'model', provider: 'local_model', endpoint: 'http://127.0.0.1:11434/v1/chat/completions', fieldsSent: ['masked_text'], notSent: [], at: '2026-12-19T10:00:00Z', latencyMs: 5000, billedCostUsd: null, status: 'ok' };
    render(<App transport={fakeTransport({ '/v1/receipts': envelope([free]) })} initialView="receipt" />);
    await screen.findByText('http://127.0.0.1:11434/v1/chat/completions');
    expect(screen.getByText('Not billed')).toBeTruthy();
    expect(screen.getByRole('main').textContent).not.toContain('\u2022\u2022\u2022');
  });

  // Video round: at a 1440-wide board panel the Fields column was clipped. The table now sits in a
  // sideways-scrolling frame and long endpoint and field text wraps, with the full text as a title.
  it('scrolls sideways instead of clipping, and wraps long endpoint and field text', async () => {
    const long = { id: 'call_3', destination: 'model', provider: 'local_model', endpoint: 'http://127.0.0.1:11434/v1/chat/completions', fieldsSent: ['case_objective', 'option_costs', 'budget_state', 'allowed_ids'], notSent: [], at: '2026-12-19T10:00:00Z', latencyMs: 9000, billedCostUsd: null, status: 'ok' };
    render(<App transport={fakeTransport({ '/v1/receipts': envelope([long]) })} initialView="receipt" />);
    const endpoint = await screen.findByText('http://127.0.0.1:11434/v1/chat/completions');
    const table = screen.getByRole('table', { name: 'Outside calls' });
    expect(table.parentElement?.className).toContain('overflow-x-auto');
    expect(endpoint.getAttribute('title')).toBe(long.endpoint);
    expect(endpoint.className).toContain('[overflow-wrap:anywhere]');
    const fields = screen.getByText('case_objective, option_costs, budget_state, allowed_ids');
    expect(fields.className).toContain('[overflow-wrap:anywhere]');
    expect(fields.className).toContain('min-w-40');
  });

  it('private display hides amounts on Receipt (T26)', async () => {
    render(<App transport={fakeTransport()} initialView="receipt" privateDisplay={true} />);
    await screen.findByText('/v1/lookup');
    const main = screen.getByRole('main');
    expect(main.textContent).not.toContain('0.02');
  });
});

describe('standard view', () => {
  it('is labelled "Standard view"', async () => {
    render(<App transport={fakeTransport()} initialView="standard" />);
    expect(await screen.findByText('Standard view')).toBeTruthy();
  });
});

describe('accessibility and layout', () => {
  it('axe finds no violation on each page', async () => {
    for (const view of ['today', 'receipt', 'standard', 'settings'] as const) {
      const { container } = render(<App transport={fakeTransport()} initialView={view} />);
      await screen.findByRole('main');
      const results = await axe.run(container);
      expect(results.violations, `${view}: ${JSON.stringify(results.violations)}`).toEqual([]);
      cleanup();
    }
  });

  it('keyboard order is identical at 375, 768 and 1440 px (T27)', async () => {
    const orders: string[] = [];
    for (const width of [375, 768, 1440]) {
      Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
      const { container } = render(<App transport={fakeTransport()} />);
      await screen.findByRole('main');
      const focusable = Array.from(
        container.querySelectorAll('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'),
      ).map((el) => el.textContent?.trim() ?? '');
      orders.push(JSON.stringify(focusable));
      cleanup();
    }
    expect(orders[0]).toBe(orders[1]);
    expect(orders[1]).toBe(orders[2]);
  });

  it('no page contains a chat input', async () => {
    for (const view of ['today', 'cases', 'plans', 'watchlist', 'decisions', 'vaults', 'receipt', 'settings', 'standard'] as const) {
      render(<App transport={fakeTransport()} initialView={view} />);
      await screen.findByRole('main');
      expect(screen.queryByRole('textbox', { name: /message|chat|prompt/i })).toBeNull();
      expect(screen.queryByPlaceholderText(/message|ask|chat/i)).toBeNull();
      cleanup();
    }
  });

  it('navigation is always reachable: conversations, the Library pages and the top-bar controls', async () => {
    render(<App transport={fakeTransport()} />);
    await screen.findByRole('main');
    const sidebar = screen.getByRole('complementary', { name: 'Sidebar' });
    expect(within(sidebar).getByRole('button', { name: 'New conversation' })).toBeTruthy();
    expect(within(sidebar).getByRole('searchbox', { name: 'Search conversations' })).toBeTruthy();
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Library' }));
    const library = within(sidebar).getByRole('navigation', { name: 'Library' });
    for (const name of ['Today', 'Cases', 'Plans', 'Watchlist', 'Decisions', 'Vaults', 'Workspaces', 'Receipt']) {
      expect(within(library).getByText(name)).toBeTruthy();
    }
    // The four always-reachable controls (04-UIUX-SPEC 4.3), and the phone menu button.
    expect(screen.getByRole('button', { name: /^Approvals/ })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Private display' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Lock' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open conversations' })).toBeTruthy();
    // The 80 rail (medium widths) reaches the same places.
    const rail = screen.getByRole('navigation', { name: 'Rail' });
    expect(within(rail).getByRole('button', { name: 'Start a new conversation' })).toBeTruthy();
    expect(within(rail).getByRole('button', { name: 'Show conversations and the Library' })).toBeTruthy();
  });

  it('a new conversation has the composer; Library pages do not', async () => {
    render(<App transport={fakeTransport()} />);
    await screen.findByRole('main');
    expect(screen.getByRole('textbox', { name: 'Message' })).toBeTruthy();
    expect(screen.getByText('No open decisions. Add one.')).toBeTruthy();
  });

  it('the full-height frame holds every positioned descendant, so the page itself never scrolls (acceptance 0.1.0)', async () => {
    render(<App transport={fakeTransport()} />);
    await screen.findByRole('main');
    // A screen-reader-only or absolutely placed element deep in the thread used the page as its
    // containing block, made the page taller than the window, and attaching a file scrolled the
    // top bar out of view. The frame is that block now, and it clips.
    const frame = screen.getByTestId('chat-shell');
    expect(frame.className).toMatch(/\brelative\b/);
    expect(frame.className).toMatch(/\boverflow-hidden\b/);
  });
});

describe('Settings, Connections', () => {
  it('a typed key is sent once with PUT /v1/connections/{service} and never kept in the page', async () => {
    const puts: { path: string; body: string }[] = [];
    const transport: Transport = {
      async get() {
        return { ok: true, value: null };
      },
      async post() {
        return { ok: true, value: null };
      },
      async patch() {
        return { ok: true, value: null };
      },
      async put(path: string, body: string) {
        puts.push({ path, body });
        return { ok: true, value: {} };
      },
    };
    render(<App transport={transport} initialView="settings" />);
    const field = await screen.findByLabelText('OpenAI-compatible model key');
    (field as HTMLInputElement).value = 'typed-by-owner';
    const button = screen.getByRole('button', { name: 'Save model key' });
    button.click();
    await new Promise((r) => setTimeout(r, 10));
    expect(puts.length).toBe(1);
    expect(puts[0]?.path).toBe('/v1/connections/OPENAI_API_KEY');
    expect(puts[0]?.body).toContain('typed-by-owner');
    expect(puts[0]?.body).toContain('"requestId"');
    expect(document.body.innerHTML).not.toContain('typed-by-owner');
  });

  it('shows whether each key is saved, from GET /v1/connections, and never the key itself', async () => {
    const transport: Transport = {
      async get(path: string) {
        if (path === '/v1/connections') return { ok: true, value: { success: true, data: { OPENAI_API_KEY: true, MONID_API_KEY: false }, error: null, meta: {} } };
        return { ok: true, value: null };
      },
      async post() {
        return { ok: true, value: null };
      },
      async patch() {
        return { ok: true, value: null };
      },
      async put() {
        return { ok: true, value: {} };
      },
    };
    render(<App transport={transport} initialView="settings" />);
    await screen.findByLabelText('OpenAI-compatible model key');
    const states = await screen.findAllByTestId('key-state');
    expect(states.map((s) => s.textContent)).toEqual(['Saved', 'Not saved']);
    const monid = screen.getByLabelText('Monid key') as HTMLInputElement;
    monid.value = 'typed-by-owner';
    screen.getByRole('button', { name: 'Save Monid key' }).click();
    await new Promise((r) => setTimeout(r, 10));
    expect(screen.getAllByTestId('key-state').map((s) => s.textContent)).toEqual(['Saved', 'Saved']);
    expect(document.body.innerHTML).not.toContain('typed-by-owner');
  });
});
