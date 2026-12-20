import type { FormEvent } from 'react';
import { displayMoney } from '../../components/ui/amount.js';
import { Masked, PrivateInput } from '../../components/ui/masked.js';
import { apiPost } from '../../api.js';
import { money, toMinor, type CaseTabProps } from './case-data.js';
import { formText, useWrite } from './use-write.js';

// A price watch runs paid lookups on a schedule, so the owner sets the
// interval, the daily call cap, the total spend cap and the end date.
export function WatchForm({ transport, data, reload }: CaseTabProps) {
  const { busy, error, setError, run } = useWrite(reload);
  const currency = data.case.currency;
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const target = toMinor(formText(form, 'target'));
    const everyHours = Number.parseInt(formText(form, 'everyHours'), 10);
    const callsPerDay = Number.parseInt(formText(form, 'callsPerDay'), 10);
    const totalSpendUsd = Number.parseFloat(formText(form, 'totalSpendUsd'));
    const market = formText(form, 'market').toUpperCase();
    if (target === null || !(everyHours >= 1) || !(callsPerDay >= 1) || !(totalSpendUsd >= 0) || !/^[A-Z]{2}$/.test(market)) {
      return setError('Enter a target price, a two-letter market, whole hours and calls, and a spend cap.');
    }
    const body = {
      caseId: data.case.id,
      subject: { modelNumber: formText(form, 'modelNumber'), market, condition: formText(form, 'condition') },
      target: money(target, currency),
      everyHours,
      limits: { callsPerDay, totalSpendUsd, endDate: formText(form, 'endDate') },
    };
    void run(() => apiPost(transport, '/v1/watches', body));
  };
  return (
    <section aria-label="Price watch">
      <h2>Price watch</h2>
      {data.watches.length === 0 ? <p>No watch on this case.</p> : (
        <ul>
          {data.watches.map((w) => (
            <li key={w.id}>
              {w.subject.modelNumber}: target <Masked>{displayMoney(w.target)}</Masked>, {w.state}, every {w.everyHours} h until {w.limits.endDate}
            </li>
          ))}
        </ul>
      )}
      <form aria-label="Set a price watch" onSubmit={submit}>
        <label>
          Model number <input name="modelNumber" required />
        </label>
        <label>
          Market (two letters) <input name="market" maxLength={2} minLength={2} required />
        </label>
        <label>
          Condition{' '}
          <select name="condition" defaultValue="new">
            <option value="new">New</option>
            <option value="refurbished">Refurbished</option>
            <option value="used">Used</option>
          </select>
        </label>
        <label>
          Target price ({currency}) <PrivateInput name="target" inputMode="decimal" required />
        </label>
        <label>
          Check every (hours) <input name="everyHours" type="number" min={1} required />
        </label>
        <label>
          Calls per day at most <input name="callsPerDay" type="number" min={1} required />
        </label>
        <label>
          Total spend cap (USD) <input name="totalSpendUsd" type="number" min={0} step="0.01" required />
        </label>
        <label>
          Stop on <input name="endDate" type="date" required />
        </label>
        <button type="submit" disabled={busy}>Start the watch</button>
        {error !== null ? <p role="alert">{error}</p> : null}
      </form>
    </section>
  );
}
