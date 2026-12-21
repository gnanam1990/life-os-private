// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Transport } from '../../../transport.js';
import { DecideTab } from '../decide-tab.js';
import { casePayload } from '../../../chat/__tests__/fixtures.js';

// Test report: a refused decision remounted the Decide form, wiping the option, reason and
// check-in date the owner had entered. A refusal now shows its message and keeps every input.

afterEach(cleanup);

function refusingTransport(posts: unknown[]): Transport {
  const refused = { ok: true as const, value: { success: false, data: null, error: { code: 'VALIDATION', message: 'the check-in date is in the past' }, meta: {} } };
  return {
    get: async () => refused,
    post: async (_path: string, body: unknown) => {
      posts.push(body);
      return refused;
    },
    patch: async () => refused,
    put: async () => refused,
  } as unknown as Transport;
}

describe('the Decide tab', () => {
  it('a refused save shows the server message and keeps the option, reason and date', async () => {
    const posts: unknown[] = [];
    render(<DecideTab transport={refusingTransport(posts)} data={casePayload({})} reload={() => {}} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Wait' }));
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Prices drop in January.' } });
    fireEvent.change(screen.getByLabelText('Check-in date'), { target: { value: '2027-01-10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save decision' }));
    const alert = await screen.findByText(/The decision was not saved\..*check-in date is in the past/);
    expect(alert.getAttribute('role')).toBe('alert');
    expect(posts).toHaveLength(1);
    expect((screen.getByRole('radio', { name: 'Wait' }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText('Reason') as HTMLTextAreaElement).value).toBe('Prices drop in January.');
    expect((screen.getByLabelText('Check-in date') as HTMLInputElement).value).toBe('2027-01-10');
    expect(screen.queryByText('Decision saved. Nothing was sent or bought.')).toBeNull();
  });

  it('an empty reason is caught on the page and never sent', () => {
    const posts: unknown[] = [];
    render(<DecideTab transport={refusingTransport(posts)} data={casePayload({})} reload={() => {}} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Wait' }));
    fireEvent.change(screen.getByLabelText('Check-in date'), { target: { value: '2027-01-10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save decision' }));
    expect(screen.getByText('Write a reason.')).toBeTruthy();
    expect(posts).toHaveLength(0);
    expect((screen.getByLabelText('Check-in date') as HTMLInputElement).value).toBe('2027-01-10');
  });
});
