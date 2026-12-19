import { useState } from 'react';
import type { Transport } from '../transport.js';
import { go } from '../router.js';

// Opening a case is a real write to the service. Everything on this screen is
// owner-entered and labelled as such; nothing here calls a model.

type Phase = 'form' | 'opened' | 'error';

export function OpenCase({ transport }: { transport: Transport }) {
  const [phase, setPhase] = useState<Phase>('form');
  const [error, setError] = useState('');
  const [opened, setOpened] = useState<{ id: string; objective: string } | null>(null);

  const submit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const objective = String(form.get('objective') ?? '').trim();
    const template = String(form.get('template') ?? '');
    const currency = String(form.get('currency') ?? '').trim().toUpperCase();
    if (objective.length === 0 || !/^[A-Z]{3}$/.test(currency)) {
      setError('An objective and a three-letter currency code are required.');
      setPhase('error');
      return;
    }
    transport.post('/v1/cases', { template, objective, currency }).then((res) => {
      if (!res.ok) {
        setError(res.error);
        setPhase('error');
        return;
      }
      const body = res.value as { success: boolean; data: { caseId: string } | null; error?: { message: string } };
      if (!body.success || body.data === null) {
        setError(body.error?.message ?? 'the service refused the write');
        setPhase('error');
        return;
      }
      setOpened({ id: body.data.caseId, objective });
      setPhase('opened');
      go({ name: 'case', id: body.data.caseId, tab: 'capture' });
    });
  };

  if (phase === 'opened' && opened !== null) {
    return (
      <section aria-label="Case opened">
        <h1>Case opened</h1>
        <p>{opened.objective}</p>
        <p>Every figure you add next is labelled owner-entered until a source confirms it.</p>
      </section>
    );
  }

  return (
    <section aria-label="Open a case">
      <h1>Open a case</h1>
      {phase === 'error' ? <p role="alert">The case could not be opened: {error}</p> : null}
      <form onSubmit={submit}>
        <label>
          What changed? <input name="objective" required />
        </label>
        <label>
          Kind of decision{' '}
          <select name="template" defaultValue="repair_or_replace">
            <option value="repair_or_replace">Repair or replace</option>
            <option value="buy_or_wait">Buy or wait</option>
            <option value="renew_or_cancel">Renew or cancel</option>
            <option value="recover_money">Recover money</option>
            <option value="book_or_hold">Book or hold</option>
          </select>
        </label>
        <label>
          Currency <input name="currency" maxLength={3} minLength={3} defaultValue="INR" required />
        </label>
        <button type="submit">Open the case</button>
      </form>
    </section>
  );
}
