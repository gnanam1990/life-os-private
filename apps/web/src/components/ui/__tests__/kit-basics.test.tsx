// @vitest-environment jsdom
import './dom-setup.js';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrivateDisplayContext } from '../../../private-display.js';
import { Amount, Stat, displayMoney } from '../amount.js';
import { Button } from '../button.js';
import { Card, CardHeader, MutedPanel, SealedFrame } from '../card.js';
import { Chip, StateChip } from '../chip.js';
import { cn } from '../cn.js';
import { IconButton } from '../icon-button.js';
import { SCENARIO_STATES, VALUE_LABELS, type ScenarioState, type ValueLabelKind } from '../labels.js';
import { Masked } from '../masked.js';
import { ValueLabel, valueLabelName } from '../value-label.js';
import { TooltipProvider } from '../tooltip.js';

afterEach(cleanup);

const LABELS = Object.keys(VALUE_LABELS) as ValueLabelKind[];
const STATES = Object.keys(SCENARIO_STATES) as ScenarioState[];

describe('cn', () => {
  it('keeps a token text size and a token text colour together', () => {
    expect(cn('text-title', 'text-ink')).toBe('text-title text-ink');
  });
  it('lets a later class of the same group win', () => {
    expect(cn('rounded-card', 'rounded-input')).toBe('rounded-input');
    expect(cn('text-small', 'text-body')).toBe('text-body');
  });
});

describe('Button', () => {
  it('is a button that runs its action', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save decision</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Save decision' }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByRole('button').getAttribute('type')).toBe('button');
  });

  it('shows the disabled reason in text and does not run its action', async () => {
    const onClick = vi.fn();
    render(
      <Button variant="primary" disabledReason="Locked" onClick={onClick}>
        Look up prices
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Look up prices' });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText('Locked')).toBeTruthy();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('destructive buttons carry an icon, not a red fill', () => {
    render(<Button variant="destructive">Revoke</Button>);
    const button = screen.getByRole('button', { name: 'Revoke' });
    expect(button.querySelector('svg')).toBeTruthy();
    expect(button.className).not.toMatch(/bg-danger/);
  });

  it('renders a link with button styles through asChild', () => {
    render(
      <Button asChild>
        <a href="#receipt">Receipt</a>
      </Button>,
    );
    expect(screen.getByRole('link', { name: 'Receipt' }).className).toMatch(/rounded-pill/);
  });
});

describe('IconButton', () => {
  it('is named by its label and shows a count', () => {
    render(<IconButton label="Approvals, 2 waiting" icon={<svg />} count={2} />);
    const button = screen.getByRole('button', { name: 'Approvals, 2 waiting' });
    expect(within(button).getByText('2')).toBeTruthy();
  });
});

describe('surfaces', () => {
  it('card, muted panel and sealed frame render their content', () => {
    render(
      <>
        <Card as="section">
          <CardHeader title="Decisions" context="3" />
        </Card>
        <MutedPanel>Not sent</MutedPanel>
        <SealedFrame sealLabel="Written by code">Decide</SealedFrame>
      </>,
    );
    expect(screen.getByRole('heading', { name: 'Decisions 3' })).toBeTruthy();
    expect(screen.getByText('Not sent')).toBeTruthy();
    const sealed = screen.getByText('Decide').closest('[data-sealed]');
    expect(sealed?.className).toMatch(/shadow-sealed/);
  });
});

describe('ValueLabel', () => {
  it('renders the word and an icon for all five labels', () => {
    render(
      <div>
        {LABELS.map((l) => (
          <ValueLabel key={l} label={l} />
        ))}
      </div>,
    );
    for (const l of LABELS) {
      const word = screen.getByText(VALUE_LABELS[l].word);
      const el = word.closest(`[data-label="${l}"]`);
      expect(el?.querySelector('svg')).toBeTruthy();
    }
  });

  it('reads as "Observed, 2 hours ago"', () => {
    render(<ValueLabel label="observed" time="2 hours ago" />);
    const el = screen.getByText('Observed').closest('[data-label]');
    expect(el?.textContent?.replace('·', '')).toBe('Observed, 2 hours ago');
    expect(valueLabelName('observed', '2 hours ago')).toBe('Observed, 2 hours ago');
    expect(valueLabelName('missing')).toBe('Missing');
  });

  it('with an evidence ID it is a button that opens the source', async () => {
    const open = vi.fn();
    render(<ValueLabel label="estimated" evidenceId="ev_1" onOpenEvidence={open} />);
    await userEvent.click(screen.getByRole('button', { name: /Estimated/ }));
    expect(open).toHaveBeenCalledWith('ev_1');
  });

  it('the exact time is reachable by keyboard', async () => {
    render(
      <TooltipProvider>
        <ValueLabel label="stale" time="14 hours ago" exactTime="18 Dec 2026, 19:05" />
      </TooltipProvider>,
    );
    await userEvent.tab();
    expect(document.activeElement?.textContent).toContain('Stale');
    expect(screen.getAllByText(/18 Dec 2026, 19:05/).length).toBeGreaterThan(0);
  });
});

describe('StateChip and Chip', () => {
  it('each state shows its word and icon', () => {
    render(
      <div>
        {STATES.map((s) => (
          <StateChip key={s} state={s} />
        ))}
        <Chip>Standard view</Chip>
      </div>,
    );
    for (const s of STATES) {
      const chip = screen.getAllByText(SCENARIO_STATES[s].word)[0];
      expect(chip?.querySelector('svg')).toBeTruthy();
    }
  });
});

describe('Amount, Stat and Masked', () => {
  it('uses the true minus sign and the word Shortfall', () => {
    render(<Amount value={{ amountMinor: -15000, currency: 'INR' }} shortfallWord />);
    expect(screen.getByText('\u2212150.00 INR')).toBeTruthy();
    expect(screen.getByText('Shortfall')).toBeTruthy();
    expect(displayMoney({ amountMinor: 64000, currency: 'USD' })).toBe('640.00 USD');
  });

  it('a stat always shows its provenance', () => {
    render(<Stat label="Remaining" value={{ amountMinor: 42000, currency: 'INR' }} provenance={{ label: 'owner_entered' }} />);
    expect(screen.getByText('Remaining')).toBeTruthy();
    expect(screen.getByText('Owner-entered')).toBeTruthy();
  });

  it('private display removes the real text from the page', () => {
    render(
      <PrivateDisplayContext.Provider value={true}>
        <Amount value={{ amountMinor: 987654, currency: 'INR' }} />
        <Masked>Planted name</Masked>
      </PrivateDisplayContext.Provider>,
    );
    expect(document.body.textContent).not.toContain('9876.54');
    expect(document.body.textContent).not.toContain('Planted name');
    expect(screen.getAllByText('Hidden').length).toBe(2);
  });
});

describe('accessibility', () => {
  it('axe finds no violation in the basic components', async () => {
    const { container } = render(
      <TooltipProvider>
        <main>
          <Card>
            <CardHeader title="Decisions" />
            <Button variant="primary">Save decision</Button>
            <Button variant="destructive">Revoke</Button>
            <Button disabledReason="Locked">Look up prices</Button>
            <IconButton label="Lock" icon={<svg aria-hidden="true" />} />
            {LABELS.map((l) => (
              <ValueLabel key={l} label={l} time="2 hours ago" exactTime="19 Dec 2026, 14:05" />
            ))}
            <ValueLabel label="observed" evidenceId="ev_2" onOpenEvidence={() => undefined} />
            {STATES.map((s) => (
              <StateChip key={s} state={s} />
            ))}
            <Amount value={{ amountMinor: -100, currency: 'INR' }} shortfallWord />
          </Card>
        </main>
      </TooltipProvider>,
    );
    const results = await axe.run(container);
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });
});
