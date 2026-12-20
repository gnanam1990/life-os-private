import { useState } from 'react';
import { Masked } from '../../../components/ui/masked.js';
import { subscriptionCost, type Money } from '@lifeos/core';
import { displayMoney } from '../../../components/ui/amount.js';
import { MonitorChip, isHttpsUrl, WorkspaceCard, WorkspaceScreen, type FileMonitor, type WorkspaceScreenState } from '../shopping/workspace-ui.js';

export interface SubscriptionTimelineRow {
  date: string;
  amount: Money;
  state: 'pending' | 'posted' | 'reversed' | 'refunded';
}

export interface SubscriptionAlternative {
  id: string;
  name: string;
  price: Money;
  term: string;
}

export interface SubscriptionsData {
  subscriptionName: string;
  renewalDate: string;
  price: Money;
  periodsInHorizon: number;
  cancellationUrl: string | null;
  monitor: FileMonitor;
  timeline: readonly SubscriptionTimelineRow[];
  alternatives: readonly SubscriptionAlternative[];
}

export type SubscriptionChoice = 'keep' | 'downgrade' | 'cancel';

export interface SubscriptionsWorkspaceProps {
  state?: WorkspaceScreenState;
  data?: SubscriptionsData | undefined;
  errorMessage?: string | undefined;
  emptyMessage?: string | undefined;
  onChoose?: ((choice: SubscriptionChoice) => void) | undefined;
  onSetReminder?: ((date: string) => void) | undefined;
  onAddRenewalNotice?: ((file: File) => void) | undefined;
  onAddCancellationUrl?: ((url: string) => void) | undefined;
  onAttachConfirmation?: ((file: File) => void) | undefined;
}

function FileChoice({ label, onFile }: { label: string; onFile?: ((file: File) => void) | undefined }) {
  return (
    <label className="lo-ws-field">
      {label}
      <input type="file" accept=".pdf,image/*,.eml" onChange={(event) => {
        const file = event.target.files?.[0];
        if (file !== undefined) onFile?.(file);
      }} />
    </label>
  );
}

function CostTimelineCard({ data, onAddRenewalNotice }: {
  data: SubscriptionsData;
  onAddRenewalNotice?: ((file: File) => void) | undefined;
}) {
  const horizon = subscriptionCost(data.price, data.periodsInHorizon);
  return (
    <WorkspaceCard title={`Cost timeline: ${data.subscriptionName}`}>
      <p>Next renewal: {data.renewalDate}</p>
      <p data-testid="subscription-horizon-cost">Cost over {data.periodsInHorizon} periods: <strong><Masked>{displayMoney(horizon)}</Masked></strong></p>
      <FileChoice label="Renewal notice file" onFile={onAddRenewalNotice} />
      <div className="lo-ws-table-wrap">
        <table className="lo-ws-table">
          <thead>
            <tr><th scope="col">Date</th><th scope="col">Amount</th><th scope="col">State</th></tr>
          </thead>
          <tbody>
            {data.timeline.map((row) => (
              <tr key={`${row.date}-${row.state}`}>
                <td>{row.date}</td>
                <td><Masked>{displayMoney(row.amount)}</Masked></td>
                <td>{row.state}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </WorkspaceCard>
  );
}

function AlternativesCard({ alternatives }: { alternatives: readonly SubscriptionAlternative[] }) {
  return (
    <WorkspaceCard title="Alternatives">
      {alternatives.length === 0 ? <p>No alternatives recorded.</p> : (
        <ul>
          {alternatives.map((alternative) => (
            <li key={alternative.id}>{alternative.name}: <Masked>{displayMoney(alternative.price)}</Masked> {alternative.term}</li>
          ))}
        </ul>
      )}
      <p className="lo-ws-muted">Email silence does not prove the plan is unused.</p>
    </WorkspaceCard>
  );
}

function ChoiceCard({ onChoose, onSetReminder }: {
  onChoose?: ((choice: SubscriptionChoice) => void) | undefined;
  onSetReminder?: ((date: string) => void) | undefined;
}) {
  const [choice, setChoice] = useState<SubscriptionChoice | null>(null);
  const [choiceError, setChoiceError] = useState<string | null>(null);
  const [reminderDate, setReminderDate] = useState('');

  function saveChoice() {
    if (choice === null) {
      setChoiceError('Choose keep, downgrade or cancel.');
      return;
    }
    setChoiceError(null);
    onChoose?.(choice);
  }

  return (
    <WorkspaceCard title="Keep, downgrade or cancel">
      <fieldset>
        <legend>Owner choice</legend>
        {(['keep', 'downgrade', 'cancel'] as const).map((option) => (
          <label key={option}>
            <input type="radio" name="subscription-choice" value={option} checked={choice === option} onChange={() => setChoice(option)} />
            {option[0]?.toUpperCase() + option.slice(1)}
          </label>
        ))}
      </fieldset>
      {choiceError !== null ? <p role="alert">{choiceError}</p> : null}
      <button type="button" onClick={saveChoice}>Save subscription choice</button>
      <label className="lo-ws-field">
        Reminder date
        <input type="date" value={reminderDate} onChange={(event) => setReminderDate(event.target.value)} />
      </label>
      <button type="button" disabled={reminderDate === ''} onClick={() => onSetReminder?.(reminderDate)}>Set reminder</button>
    </WorkspaceCard>
  );
}

function CancellationLinkForm({ onAddCancellationUrl }: { onAddCancellationUrl?: ((url: string) => void) | undefined }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (!isHttpsUrl(url)) {
      setError('Enter a secure HTTPS provider page.');
      return;
    }
    setError(null);
    onAddCancellationUrl?.(url);
  }

  return (
    <>
      <label className="lo-ws-field">
        Official cancellation URL
        <input type="url" value={url} onChange={(event) => setUrl(event.target.value)} />
      </label>
      {error !== null ? <p role="alert">{error}</p> : null}
      <button type="button" disabled={url.trim() === ''} onClick={save}>Save cancellation link</button>
    </>
  );
}

function CancellationCard({ url, onAddCancellationUrl, onAttachConfirmation }: {
  url: string | null;
  onAddCancellationUrl?: ((url: string) => void) | undefined;
  onAttachConfirmation?: ((file: File) => void) | undefined;
}) {
  return (
    <WorkspaceCard title="Official cancellation link">
      {url === null ? <p className="lo-ws-warning">Official cancellation link missing. Add the provider page before acting.</p> : null}
      {url !== null && isHttpsUrl(url) ? (
        <a className="lo-ws-button" href={url} target="_blank" rel="noopener noreferrer">Open the provider&apos;s cancellation page</a>
      ) : null}
      {url !== null && !isHttpsUrl(url) ? <p className="lo-ws-warning">Cancellation link is not a secure HTTPS page.</p> : null}
      <CancellationLinkForm onAddCancellationUrl={onAddCancellationUrl} />
      <FileChoice label="Provider confirmation file" onFile={onAttachConfirmation} />
      <p>The app opens the provider page. It cancels nothing itself.</p>
    </WorkspaceCard>
  );
}

export function SubscriptionsWorkspace({
  state = 'ready',
  data,
  errorMessage,
  emptyMessage,
  onChoose,
  onSetReminder,
  onAddRenewalNotice,
  onAddCancellationUrl,
  onAttachConfirmation,
}: SubscriptionsWorkspaceProps) {
  return (
    <WorkspaceScreen title="Subscriptions" state={state} errorMessage={errorMessage} emptyMessage={emptyMessage}>
      {data === undefined ? null : (
        <>
          <MonitorChip monitor={data.monitor} />
          <div className="lo-ws-grid">
            <CostTimelineCard data={data} onAddRenewalNotice={onAddRenewalNotice} />
            <AlternativesCard alternatives={data.alternatives} />
            <ChoiceCard onChoose={onChoose} onSetReminder={onSetReminder} />
            <CancellationCard url={data.cancellationUrl} onAddCancellationUrl={onAddCancellationUrl} onAttachConfirmation={onAttachConfirmation} />
          </div>
        </>
      )}
    </WorkspaceScreen>
  );
}
