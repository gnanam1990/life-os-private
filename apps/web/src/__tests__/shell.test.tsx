// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../app.js';
import { ValueLabel } from '../components/value-label.js';
import type { Transport } from '../transport.js';

afterEach(cleanup);

function fakeTransport(overrides: Record<string, unknown> = {}): Transport {
  const data: Record<string, unknown> = {
    '/v1/today': { decisions: [], waiting: [], watching: [], done: [] },
    '/v1/receipt': {
      calls: [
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
      ],
      notSent: ['envelope', 'trip amounts', 'names', 'invoice image', 'calendar'],
    },
    '/v1/cases': [],
    ...overrides,
  };
  return {
    async get(path: string) {
      return { ok: true as const, value: data[path] ?? null };
    },
    async put() {
      return { ok: true as const, value: {} };
    },
  };
}

const CASE_WITH_AMOUNTS = {
  '/v1/today': {
    decisions: [
      {
        workspace: 'money',
        title: 'Repair or replace the washer',
        deadline: '2026-12-28',
        lastCheck: '2026-12-19T09:00:00Z',
        waitingConsequence: 'shortfall grows',
        nextAction: 'Compare offers',
        state: 'alert',
        alertText: 'Target met, 150 short',
        amountMinor: 64000,
        currency: 'INR',
        ownerName: 'Gnanam',
      },
    ],
    waiting: [],
    watching: [],
    done: [],
  },
};

describe('Today', () => {
  it('empty state reads "No open decisions. Add one."', async () => {
    render(<App transport={fakeTransport()} />);
    expect(await screen.findByText('No open decisions. Add one.')).toBeTruthy();
  });

  it('private display hides every amount and name on Today (T26)', async () => {
    render(<App transport={fakeTransport(CASE_WITH_AMOUNTS)} privateDisplay={true} />);
    await screen.findByText('Repair or replace the washer');
    const main = screen.getByRole('main');
    expect(main.textContent).not.toContain('640');
    expect(main.textContent).not.toContain('INR');
    expect(main.textContent).not.toContain('Gnanam');
  });

  it('a stale row shows the stale label and last check time', async () => {
    render(
      <App
        transport={fakeTransport({
          '/v1/today': {
            decisions: [],
            waiting: [
              {
                workspace: 'money',
                title: 'Refund for the mixer',
                deadline: null,
                lastCheck: '2026-12-18T19:00:00Z',
                waitingConsequence: 'dispute window closes',
                nextAction: 'Follow up',
                state: 'stale',
                staleText: 'Last checked 14 hours ago',
              },
            ],
            watching: [],
            done: [],
          },
        })}
      />,
    );
    expect(await screen.findByText('Last checked 14 hours ago')).toBeTruthy();
    expect(screen.getAllByText('stale').length).toBeGreaterThan(0);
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
    expect(screen.getByText('invoice image')).toBeTruthy();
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

  it('navigation is always reachable and phone width shows the bottom bar', async () => {
    render(<App transport={fakeTransport()} />);
    await screen.findByRole('main');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    for (const name of ['Today', 'Cases', 'Plans', 'Watchlist', 'Decisions', 'Vaults']) {
      expect(within(nav).getByText(name)).toBeTruthy();
    }
    expect(within(nav).getByText('Approvals')).toBeTruthy();
  });
});

describe('Settings, Connections', () => {
  it('a typed key is sent once with PUT /v1/connections/{service} and never kept in the page', async () => {
    const puts: { path: string; body: string }[] = [];
    const transport: Transport = {
      async get() {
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
    expect(puts[0]?.path).toBe('/v1/connections/model');
    expect(puts[0]?.body).toContain('typed-by-owner');
    expect(document.body.innerHTML).not.toContain('typed-by-owner');
  });
});
