// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import { ShoppingWorkspace, type ShoppingData } from '../shopping-workspace.js';

afterEach(cleanup);

const INR = 'INR';
const money = (amountMinor: number) => ({ amountMinor, currency: INR });

const baseData: ShoppingData = {
  itemName: 'Washer W100',
  requiredSpec: { modelNumber: 'W100', condition: 'new', warrantyMonths: 12, currency: INR },
  target: money(5500000),
  monitor: { name: 'Price watch', lastImportAt: '2026-12-18', intervalDays: 7, nowIso: '2026-12-19T09:00:00Z' },
  quoteRequest: {
    recipient: 'supplier@example.invalid',
    item: 'Washer W100',
    specifications: ['new condition', '12 month warranty', 'delivered price'],
  },
  offers: [
    {
      id: 'offer-exact-a',
      merchant: 'Merchant A',
      modelNumber: 'W100',
      condition: 'new',
      warrantyMonths: 12,
      price: money(6000000),
      delivery: money(100000),
      fees: money(0),
      observedAt: '2026-12-19T06:00:00Z',
      checkoutUrl: 'https://merchant-a.example/checkout',
    },
    {
      id: 'offer-exact-b',
      merchant: 'Merchant B',
      modelNumber: 'W100',
      condition: 'new',
      warrantyMonths: 12,
      price: money(5900000),
      delivery: money(50000),
      fees: money(0),
      observedAt: '2026-12-19T06:30:00Z',
      checkoutUrl: 'https://merchant-b.example/checkout',
    },
    {
      id: 'offer-variant',
      merchant: 'Merchant C',
      modelNumber: 'W200',
      condition: 'new',
      warrantyMonths: 12,
      price: money(100000),
      delivery: money(0),
      fees: money(0),
      observedAt: '2026-12-19T07:00:00Z',
      checkoutUrl: 'https://merchant-c.example/checkout',
    },
  ],
};

describe('Shopping workspace', () => {
  it('ranks only offers with the same model, condition, warranty, currency and complete fees', () => {
    render(<ShoppingWorkspace state="ready" data={baseData} />);
    expect(screen.getByTestId('best-offer').textContent).toContain('Merchant B');
    expect(screen.getByTestId('best-offer').textContent).toContain('59,500.00 INR');
    expect(screen.getByTestId('offer-offer-variant').textContent).toContain('Not ranked');
    expect(screen.getByTestId('offer-offer-variant').textContent).toContain('different model');
  });

  it('an unknown delivered total is not ranked cheapest', () => {
    const data: ShoppingData = {
      ...baseData,
      offers: [
        { ...baseData.offers[0]!, delivery: null },
        { ...baseData.offers[1]! },
      ],
    };
    render(<ShoppingWorkspace state="ready" data={data} />);
    expect(screen.getByTestId('offer-offer-exact-a').textContent).toContain('Not ranked');
    expect(screen.getByTestId('best-offer').textContent).toContain('Merchant B');
  });

  it('opens the merchant checkout in the browser and records no purchase', () => {
    render(<ShoppingWorkspace state="ready" data={baseData} />);
    const link = screen.getAllByRole('link', { name: "Open the merchant's checkout" })[0] as HTMLAnchorElement;
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
    expect(screen.getByText('The app records no purchase.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /buy|purchase/i })).toBeNull();
  });

  it('a non-HTTPS checkout URL is not rendered as a link', () => {
    const data: ShoppingData = {
      ...baseData,
      offers: [{ ...baseData.offers[0]!, checkoutUrl: 'javascript:alert(1)' }],
    };
    render(<ShoppingWorkspace state="ready" data={data} />);
    expect(screen.queryByRole('link', { name: "Open the merchant's checkout" })).toBeNull();
    expect(screen.getByText('Checkout link is not a secure HTTPS page.')).toBeTruthy();
  });

  it('hands off a quote request draft and sets a watch without sending anything', () => {
    const handedOff: string[] = [];
    const watched: number[] = [];
    render(
      <ShoppingWorkspace
        state="ready"
        data={baseData}
        onHandoffQuoteRequest={(id) => handedOff.push(id)}
        onSetWatch={(targetMinor) => watched.push(targetMinor)}
      />,
    );
    expect(screen.getByText(/Quote request draft/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hand off quote request' }));
    expect(handedOff).toEqual(['quote-washer-w100']);
    fireEvent.change(screen.getByLabelText('Target price in minor units'), { target: { value: '5400000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set a watch' }));
    expect(watched).toEqual([5400000]);
  });

  it('each of the four states passes axe at 375 px', async () => {
    Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
    for (const state of ['loading', 'empty', 'error', 'ready'] as const) {
      const { container } = render(
        <ShoppingWorkspace state={state} data={state === 'ready' ? baseData : undefined} errorMessage="The workspace could not be read." />,
      );
      const results = await axe.run(container);
      expect(results.violations, `${state}: ${JSON.stringify(results.violations)}`).toEqual([]);
      cleanup();
    }
  });
});
