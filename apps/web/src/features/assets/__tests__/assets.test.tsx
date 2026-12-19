// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import { AssetScreen, type AssetViewData } from '../asset-screen.js';

afterEach(cleanup);

const ASSET: AssetViewData = {
  asset: {
    id: 'asset-1',
    kind: 'appliance',
    brand: 'Brand',
    modelNumber: 'W100',
    purchaseDate: '2024-01-10',
    confirmed: true,
  },
  serviceHistory: [{ id: 'service-1', date: '2025-04-10', label: 'Bearing replaced' }],
  dimensions: [
    { axis: 'width', value: 60, unit: 'cm' },
    { axis: 'depth', value: null, unit: 'cm' },
  ],
  partOptions: [{ id: 'part-1', label: 'Original pump', state: 'available' }],
  coverage: null,
};

async function expectAxeClean(container: HTMLElement) {
  const results = await axe.run(container);
  expect(results.violations, JSON.stringify(results.violations)).toEqual([]);
}

describe('Asset view', () => {
  it('shows the asset, history, dimensions, part options and the coverage rule', async () => {
    render(<AssetScreen status="success" asset={ASSET} />);
    expect(await screen.findByText('Brand W100')).toBeTruthy();
    expect(screen.getByText('Bearing replaced')).toBeTruthy();
    expect(screen.getByText('width: 60 cm')).toBeTruthy();
    expect(screen.getByText('depth: unknown')).toBeTruthy();
    expect(screen.getByText('Original pump')).toBeTruthy();
    expect(screen.getByText('No written coverage terms on file. Coverage is not shown.')).toBeTruthy();
  });

  it('shows coverage only when written terms and a region exist', async () => {
    render(
      <AssetScreen
        status="success"
        asset={{ ...ASSET, coverage: { terms: 'Parts and labour for two years', region: 'India' } }}
      />,
    );
    expect(await screen.findByText('Parts and labour for two years')).toBeTruthy();
    expect(screen.getByText('Region: India')).toBeTruthy();
  });


  it('treats blank coverage terms or region as unavailable', async () => {
    render(<AssetScreen status="success" asset={{ ...ASSET, coverage: { terms: '  ', region: 'India' } }} />);
    expect(await screen.findByText('No written coverage terms on file. Coverage is not shown.')).toBeTruthy();
    cleanup();

    render(<AssetScreen status="success" asset={{ ...ASSET, coverage: { terms: 'Parts and labour', region: ' ' } }} />);
    expect(await screen.findByText('No written coverage terms on file. Coverage is not shown.')).toBeTruthy();
    expect(screen.queryByText('Parts and labour')).toBeNull();
  });

  it('the standard fallback keeps an available asset visible', () => {
    render(<AssetScreen status="error" asset={ASSET} />);
    expect(screen.getByText('Standard view')).toBeTruthy();
    expect(screen.getByText('Brand W100')).toBeTruthy();
    expect(screen.getByText('Bearing replaced')).toBeTruthy();
  });

  it('empty, loading, error and success states are present and pass axe', async () => {
    const empty = render(<AssetScreen status="empty" />);
    expect(screen.getByText('No assets yet. Add an invoice to register one.')).toBeTruthy();
    await expectAxeClean(empty.container);
    cleanup();

    const loading = render(<AssetScreen status="loading" />);
    expect(screen.getByText('Preparing this view…')).toBeTruthy();
    await expectAxeClean(loading.container);
    cleanup();

    const failed = render(<AssetScreen status="error" />);
    expect(screen.getByText('Standard view')).toBeTruthy();
    await expectAxeClean(failed.container);
    cleanup();

    const success = render(<AssetScreen status="success" asset={ASSET} />);
    await screen.findByText('Brand W100');
    await expectAxeClean(success.container);
  });
});
