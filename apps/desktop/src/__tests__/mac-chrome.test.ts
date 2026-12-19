import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MAC_CHROME_SELECTORS } from '@lifeos/platform-desktop/electron';

// The macOS stylesheet reaches the web shell through attribute selectors.
// If the shell is restructured, this test fails instead of the traffic lights
// silently overlapping the brand mark or the window losing its drag region.
const shell = readFileSync(join(__dirname, '..', '..', '..', 'web', 'src', 'chat', 'chat-shell.tsx'), 'utf8');
const sidebar = readFileSync(join(__dirname, '..', '..', '..', 'web', 'src', 'chat', 'sidebar', 'sidebar.tsx'), 'utf8');

describe('macOS chrome selectors match the web shell', () => {
  it('finds the shell, rail, sidebar, top bar and main landmarks', () => {
    expect(MAC_CHROME_SELECTORS.shell).toContain('chat-shell');
    expect(shell).toContain('data-testid="chat-shell"');
    expect(shell).toMatch(/<nav aria-label="Rail"/);
    expect(shell).toMatch(/<aside aria-label="Sidebar"/);
    expect(shell).toMatch(/<header className=/);
    expect(shell).toMatch(/<main id="main"/);
  });

  it('finds the brand mark first in the rail and in the sidebar head', () => {
    const railStart = shell.indexOf('<nav aria-label="Rail"');
    const railHead = shell.slice(railStart, shell.indexOf('<button', railStart));
    expect(railHead).toMatch(/<div className="[^"]*h-12[^"]*">\s*<span aria-hidden="true"/);
    const head = sidebar.slice(sidebar.indexOf('return (\n    <div className="flex h-full min-h-0 flex-col">'));
    expect(head).toMatch(/<div className="flex h-14[^"]*">\s*<span aria-hidden="true"/);
  });

  it('finds the scrolling wrapper of the routed screens', () => {
    expect(shell).toMatch(/<div className="min-h-0 flex-1 overflow-y-auto">/);
  });
});
