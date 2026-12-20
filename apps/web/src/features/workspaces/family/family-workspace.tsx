import { useState } from 'react';
import { Masked } from '../../../components/ui/masked.js';
import { type Money } from '@lifeos/core';
import { displayMoney } from '../../../components/ui/amount.js';
import { MonitorChip, parseMinorUnits, sumMoney, WorkspaceCard, WorkspaceScreen, type FileMonitor, type WorkspaceScreenState } from '../shopping/workspace-ui.js';

export interface FamilyNeedWant {
  id: string;
  name: string;
  amount: Money;
  neededBy: string | null;
}

export interface FamilyContribution {
  id: string;
  person: string;
  promised: Money;
  received: Money | null;
  verified: boolean;
}

export interface FamilyData {
  monitor: FileMonitor;
  viewer: { person: string; canSeeAmounts: boolean; isChild: boolean };
  needs: readonly FamilyNeedWant[];
  wants: readonly FamilyNeedWant[];
  contributions: readonly FamilyContribution[];
  visibility: readonly { person: string; canSeeAmounts: boolean; canSeeDetails: boolean }[];
  shortlist: readonly { id: string; member: string; item: string; targetPrice: Money | null }[];
}

export interface FamilyWorkspaceProps {
  state?: WorkspaceScreenState;
  data?: FamilyData | undefined;
  errorMessage?: string | undefined;
  emptyMessage?: string | undefined;
  onAddGoal?: ((name: string, targetMinor: number) => void) | undefined;
  onAddContribution?: ((person: string, promisedMinor: number) => void) | undefined;
  onAddFee?: ((name: string, amountMinor: number) => void) | undefined;
  onAddWishlistEntry?: ((member: string, item: string) => void) | undefined;
  onImportBusyTimes?: ((file: File) => void) | undefined;
  onSetVisibility?: ((person: string, canSeeAmounts: boolean, canSeeDetails: boolean) => void) | undefined;
}

function amountOrHidden(canSeeAmounts: boolean, amount: Money | null): string {
  if (!canSeeAmounts) return 'Amount hidden';
  return amount === null ? 'not received' : displayMoney(amount);
}

function totalOrHidden(canSeeAmounts: boolean, total: Money | null): string {
  if (!canSeeAmounts) return 'Amount hidden';
  return total === null ? 'mixed currencies' : displayMoney(total);
}

function MinorAmountButton({ disabled, label, onClick }: { disabled: boolean; label: string; onClick: () => void }) {
  return <button type="button" disabled={disabled} onClick={onClick}>{label}</button>;
}

function AddContributionForm({ onAddContribution }: { onAddContribution?: ((person: string, promisedMinor: number) => void) | undefined }) {
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const parsed = parseMinorUnits(amount);
  const ready = person.trim() !== '' && parsed !== null;
  return (
    <details>
      <summary>Add a contribution</summary>
      <label className="lo-ws-field">Contribution person<input value={person} onChange={(event) => setPerson(event.target.value)} /></label>
      <label className="lo-ws-field">Promised amount in minor units<input inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
      <MinorAmountButton disabled={!ready} label="Add contribution" onClick={() => { if (parsed !== null) onAddContribution?.(person.trim(), parsed); }} />
    </details>
  );
}

function AddGoalForm({ onAddGoal }: { onAddGoal?: ((name: string, targetMinor: number) => void) | undefined }) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const parsed = parseMinorUnits(amount);
  const ready = name.trim() !== '' && parsed !== null;
  return (
    <details>
      <summary>Add a goal</summary>
      <label className="lo-ws-field">Goal name<input value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label className="lo-ws-field">Goal amount in minor units<input inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
      <MinorAmountButton disabled={!ready} label="Add goal" onClick={() => { if (parsed !== null) onAddGoal?.(name.trim(), parsed); }} />
    </details>
  );
}

function AddFeeForm({ onAddFee }: { onAddFee?: ((name: string, amountMinor: number) => void) | undefined }) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const parsed = parseMinorUnits(amount);
  const ready = name.trim() !== '' && parsed !== null;
  return (
    <details>
      <summary>Add a fee</summary>
      <label className="lo-ws-field">Fee name<input value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label className="lo-ws-field">Fee amount in minor units<input inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
      <MinorAmountButton disabled={!ready} label="Add fee" onClick={() => { if (parsed !== null) onAddFee?.(name.trim(), parsed); }} />
    </details>
  );
}

function WishlistForm({ onAddWishlistEntry }: { onAddWishlistEntry?: ((member: string, item: string) => void) | undefined }) {
  const [member, setMember] = useState('');
  const [item, setItem] = useState('');
  const ready = member.trim() !== '' && item.trim() !== '';
  return (
    <details>
      <summary>Add a wishlist entry</summary>
      <label className="lo-ws-field">Member<input value={member} onChange={(event) => setMember(event.target.value)} /></label>
      <label className="lo-ws-field">Item<input value={item} onChange={(event) => setItem(event.target.value)} /></label>
      <button type="button" disabled={!ready} onClick={() => onAddWishlistEntry?.(member.trim(), item.trim())}>Add wishlist entry</button>
    </details>
  );
}

function NeedWantList({ title, items, canSeeAmounts, testId }: { title: string; items: readonly FamilyNeedWant[]; canSeeAmounts: boolean; testId: string }) {
  return (
    <div data-testid={testId}>
      <h3>{title}</h3>
      {items.length === 0 ? <p>No {title.toLowerCase()} recorded.</p> : (
        <ul>{items.map((item) => <li key={item.id}>{item.name}: <Masked>{amountOrHidden(canSeeAmounts, item.amount)}</Masked>{item.neededBy === null ? '' : ` by ${item.neededBy}`}</li>)}</ul>
      )}
    </div>
  );
}

function NeedsWantsCard({ data, canAct, onAddGoal }: { data: FamilyData; canAct: boolean; onAddGoal?: ((name: string, targetMinor: number) => void) | undefined }) {
  return (
    <WorkspaceCard title="Needs against wants">
      <NeedWantList title="Needs" items={data.needs} canSeeAmounts={data.viewer.canSeeAmounts} testId="needs-list" />
      <NeedWantList title="Wants" items={data.wants} canSeeAmounts={data.viewer.canSeeAmounts} testId="wants-list" />
      {canAct ? <AddGoalForm onAddGoal={onAddGoal} /> : null}
    </WorkspaceCard>
  );
}

function ContributionRows({ data }: { data: FamilyData }) {
  return (
    <tbody>
      {data.contributions.map((contribution) => (
        <tr key={contribution.id}>
          <td>{contribution.person}</td>
          <td><Masked>{amountOrHidden(data.viewer.canSeeAmounts, contribution.promised)}</Masked></td>
          <td><Masked>{amountOrHidden(data.viewer.canSeeAmounts, contribution.received)}</Masked></td>
          <td>{contribution.verified ? 'verified' : 'not verified'}</td>
        </tr>
      ))}
    </tbody>
  );
}

function ContributionPlanCard({ data, promised, received, available, canAct, onAddContribution, onAddFee }: {
  data: FamilyData;
  promised: Money | null;
  received: Money | null;
  available: Money | null;
  canAct: boolean;
  onAddContribution?: ((person: string, promisedMinor: number) => void) | undefined;
  onAddFee?: ((name: string, amountMinor: number) => void) | undefined;
}) {
  return (
    <WorkspaceCard title="Contribution plan">
      <p data-testid="promised-total">Promised total: <Masked>{totalOrHidden(data.viewer.canSeeAmounts, promised)}</Masked></p>
      <p data-testid="received-total">Received total: <Masked>{totalOrHidden(data.viewer.canSeeAmounts, received)}</Masked></p>
      <p data-testid="available-funds">Available: <Masked>{totalOrHidden(data.viewer.canSeeAmounts, available)}</Masked></p>
      <p className="lo-ws-muted">Only received money raises the available figure.</p>
      <p className="lo-ws-muted">Unverified received money stays out of the available figure.</p>
      <div className="lo-ws-table-wrap">
        <table className="lo-ws-table">
          <thead><tr><th scope="col">Person</th><th scope="col">Promised</th><th scope="col">Received</th><th scope="col">Verified</th></tr></thead>
          <ContributionRows data={data} />
        </table>
      </div>
      {canAct ? <AddContributionForm onAddContribution={onAddContribution} /> : null}
      {canAct ? <AddFeeForm onAddFee={onAddFee} /> : null}
    </WorkspaceCard>
  );
}

function VisibilityEntry({ entry, disabled, onSetVisibility }: {
  entry: { person: string; canSeeAmounts: boolean; canSeeDetails: boolean };
  disabled: boolean;
  onSetVisibility?: ((person: string, canSeeAmounts: boolean, canSeeDetails: boolean) => void) | undefined;
}) {
  return (
    <fieldset>
      <legend>{entry.person}</legend>
      <label>
        <input type="checkbox" checked={entry.canSeeAmounts} disabled={disabled} onChange={(event) => onSetVisibility?.(entry.person, event.target.checked, entry.canSeeDetails)} />
        Can see amounts
      </label>
      <label>
        <input type="checkbox" checked={entry.canSeeDetails} disabled={disabled} onChange={(event) => onSetVisibility?.(entry.person, entry.canSeeAmounts, event.target.checked)} />
        Can see details
      </label>
    </fieldset>
  );
}

function VisibilityCard({ data, canAct, onImportBusyTimes, onSetVisibility }: {
  data: FamilyData;
  canAct: boolean;
  onImportBusyTimes?: ((file: File) => void) | undefined;
  onSetVisibility?: ((person: string, canSeeAmounts: boolean, canSeeDetails: boolean) => void) | undefined;
}) {
  return (
    <WorkspaceCard title="Per-person visibility">
      <p className="lo-ws-muted">Only permitted details are shared.</p>
      {data.visibility.map((entry) => <VisibilityEntry key={entry.person} entry={entry} disabled={data.viewer.isChild} onSetVisibility={onSetVisibility} />)}
      {canAct ? (
        <label className="lo-ws-field">
          Import busy times (.ics)
          <input type="file" accept=".ics,text/calendar" onChange={(event) => {
            const file = event.target.files?.[0];
            if (file !== undefined) onImportBusyTimes?.(file);
          }} />
        </label>
      ) : null}
    </WorkspaceCard>
  );
}

function ShortlistCard({ data, canAct, onAddWishlistEntry }: {
  data: FamilyData;
  canAct: boolean;
  onAddWishlistEntry?: ((member: string, item: string) => void) | undefined;
}) {
  return (
    <WorkspaceCard title="Shopping shortlist" testId="shopping-shortlist">
      {data.shortlist.length === 0 ? <p>No wishlist entries.</p> : (
        <ul>{data.shortlist.map((entry) => <li key={entry.id}>{entry.member}: {entry.item} — <Masked>{amountOrHidden(data.viewer.canSeeAmounts, entry.targetPrice)}</Masked></li>)}</ul>
      )}
      {canAct ? <WishlistForm onAddWishlistEntry={onAddWishlistEntry} /> : null}
    </WorkspaceCard>
  );
}

export function FamilyWorkspace({
  state = 'ready',
  data,
  errorMessage,
  emptyMessage,
  onAddGoal,
  onAddContribution,
  onAddFee,
  onAddWishlistEntry,
  onImportBusyTimes,
  onSetVisibility,
}: FamilyWorkspaceProps) {
  const currency = data?.contributions[0]?.promised.currency ?? data?.needs[0]?.amount.currency ?? 'INR';
  const promised = sumMoney(data?.contributions.map((contribution) => contribution.promised) ?? [], currency);
  const received = sumMoney(data?.contributions.flatMap((contribution) => contribution.received === null ? [] : [contribution.received]) ?? [], currency);
  const available = sumMoney(data?.contributions.flatMap((contribution) => contribution.received === null || !contribution.verified ? [] : [contribution.received]) ?? [], currency);
  const canAct = data !== undefined && !data.viewer.isChild;

  return (
    <WorkspaceScreen title="Family" state={state} errorMessage={errorMessage} emptyMessage={emptyMessage}>
      {data === undefined ? null : (
        <>
          <MonitorChip monitor={data.monitor} />
          {data.viewer.isChild ? <p className="lo-ws-warning">A child profile has no financial control and no outside action.</p> : null}
          <div className="lo-ws-grid">
            <NeedsWantsCard data={data} canAct={canAct} onAddGoal={onAddGoal} />
            <ContributionPlanCard data={data} promised={promised} received={received} available={available} canAct={canAct} onAddContribution={onAddContribution} onAddFee={onAddFee} />
            <VisibilityCard data={data} canAct={canAct} onImportBusyTimes={onImportBusyTimes} onSetVisibility={onSetVisibility} />
            <ShortlistCard data={data} canAct={canAct} onAddWishlistEntry={onAddWishlistEntry} />
          </div>
        </>
      )}
    </WorkspaceScreen>
  );
}
