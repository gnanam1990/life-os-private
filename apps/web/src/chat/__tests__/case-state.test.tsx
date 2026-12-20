// @vitest-environment jsdom
import '../../components/ui/__tests__/dom-setup.js';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CaseStateChip } from '../cards/case-state.js';

afterEach(cleanup);

// Video round: right after a decision was saved the board header changed from "Open" to a bare
// "Waiting". Waiting is the spec's state (UIUX 410, PRD US-08: a saved decision moves the case to
// Waiting), so the state stays; the header now says in plain words what it waits for.
describe('case state in the board header', () => {
  it('says what a waiting case waits for, keeping the spec word first', () => {
    render(<CaseStateChip state="waiting" detailed />);
    const chip = screen.getByText('Waiting for the outcome');
    expect(chip.closest('[title]')?.getAttribute('title')).toMatch(/Decision saved/);
  });

  it('keeps the bare word where space is short (sidebar, cards)', () => {
    render(<CaseStateChip state="waiting" />);
    expect(screen.getByText('Waiting')).toBeTruthy();
  });

  it('shows Open and Done as the spec words', () => {
    render(
      <>
        <CaseStateChip state="open" detailed />
        <CaseStateChip state="done" detailed />
      </>,
    );
    expect(screen.getByText('Open')).toBeTruthy();
    expect(screen.getByText('Done')).toBeTruthy();
  });
});
