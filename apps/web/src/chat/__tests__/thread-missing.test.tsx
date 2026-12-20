// @vitest-environment jsdom
import '../../components/ui/__tests__/dom-setup.js';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ThreadLoadError } from '../thread/thread-view.js';

// QA 0.1.0: a conversation link opened in another browser profile reaches a different vault (each
// browser keeps its own), and the page said "it was never saved" with only Try again.

afterEach(cleanup);

describe('a conversation that is not in this vault', () => {
  it('says it may belong to a vault opened elsewhere and offers a new conversation', () => {
    render(<ThreadLoadError code="NOT_FOUND" onRetry={() => {}} />);
    expect(screen.getByText(/not in the vault this window has open/i)).toBeTruthy();
    expect(screen.getByText(/another browser or profile/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Start a new conversation' }).getAttribute('href')).toBe('#/new');
    expect(screen.queryByText(/never saved/i)).toBeNull();
  });

  it('keeps Try again for other errors', () => {
    render(<ThreadLoadError code="INTERNAL" onRetry={() => {}} />);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});
