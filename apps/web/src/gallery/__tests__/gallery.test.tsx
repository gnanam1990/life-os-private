// @vitest-environment jsdom
import '../../components/ui/__tests__/dom-setup.js';
import { cleanup, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import { Gallery } from '../gallery.js';

afterEach(cleanup);

describe('component gallery', () => {
  it('renders every section in light and dark', () => {
    render(<Gallery />);
    for (const title of ['Tokens', 'Buttons and chips', 'Surfaces', 'Labels, states and amounts', 'Forms and controls', 'Dialogs, sheets and menus', 'Tables, envelope and progress', 'Empty, loading and error', 'Page header, sections and banners']) {
      expect(screen.getByRole('heading', { level: 2, name: title })).toBeTruthy();
    }
    expect(document.querySelectorAll('[data-theme="light"]').length).toBeGreaterThan(10);
    expect(document.querySelectorAll('[data-theme="dark"]').length).toBeGreaterThan(10);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('axe finds no violation in the whole gallery', async () => {
    const { container } = render(<Gallery />);
    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations, JSON.stringify(results.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]), null, 1)).toEqual([]);
  }, 30000);
});
