import { useState } from 'react';
import { Masked } from '../../../components/ui/masked.js';
import { canClose, type Money } from '@lifeos/core';
import { displayMoney } from '../../../components/ui/amount.js';
import { MonitorChip, WorkspaceCard, WorkspaceScreen, type FileMonitor, type WorkspaceScreenState } from '../shopping/workspace-ui.js';

export interface StatementImportPreview {
  fileName: string;
  columns: readonly string[];
  rows: readonly (readonly string[])[];
}

export type LedgerEntryState = 'pending' | 'posted' | 'reversed' | 'refunded';

export interface FinanceLedgerEntry {
  id: string;
  description: string;
  amount: Money;
  direction: 'credit' | 'debit';
  state: LedgerEntryState;
  at: string;
  hasReceipt: boolean;
}

export type RecoveryClosure = 'verified' | 'owner_reported' | 'denied' | 'withdrawn' | 'unresolved';

export interface FinanceObligation {
  id: string;
  counterparty: string;
  due: Money;
  openAmount: Money;
  expectedDate: string;
  state: 'open' | 'follow_up_queued' | 'follow_up_sent' | 'closed';
  closure: RecoveryClosure | null;
  closureEvidence: {
    matchedAmount: boolean;
    providerConfirmed: boolean;
    ownerConfirmed: boolean;
    denied?: boolean | undefined;
    withdrawn?: boolean | undefined;
  };
}

export interface FinanceData {
  monitor: FileMonitor;
  importPreview: StatementImportPreview | null;
  obligation: FinanceObligation;
  timeline: readonly { at: string; label: string }[];
  ledgerEntries: readonly FinanceLedgerEntry[];
  possibleDuplicates: readonly { id: string; firstEntryId: string; secondEntryId: string; reason: string }[];
  followUpDraft: string;
}

export interface ImportConfirmation {
  moneyOutColumn: string;
  currency: string;
}

export interface FinanceWorkspaceProps {
  state?: WorkspaceScreenState;
  data?: FinanceData | undefined;
  errorMessage?: string | undefined;
  emptyMessage?: string | undefined;
  onConfirmImport?: ((confirmation: ImportConfirmation) => void) | undefined;
  onImportFile?: ((file: File) => void) | undefined;
  onMatchCredit?: ((entryId: string) => void) | undefined;
  onResolveDuplicate?: ((duplicateId: string, resolution: 'confirmed_duplicate' | 'not_duplicate') => void) | undefined;
  onHandoffFollowUp?: ((text: string) => void) | undefined;
  onCloseCase?: ((closure: RecoveryClosure) => void) | undefined;
}

const LEDGER_STATES: readonly { state: LedgerEntryState; title: string }[] = [
  { state: 'pending', title: 'Pending' },
  { state: 'posted', title: 'Posted' },
  { state: 'reversed', title: 'Reversed' },
  { state: 'refunded', title: 'Refunded' },
];

function closureAllowed(closure: RecoveryClosure, evidence: FinanceObligation['closureEvidence']): boolean {
  if (closure === 'verified' || closure === 'owner_reported') return canClose(evidence) === closure;
  if (closure === 'denied') return evidence.denied === true;
  if (closure === 'withdrawn') return evidence.withdrawn === true;
  return true;
}

function ImportPreviewTable({ preview }: { preview: StatementImportPreview }) {
  return (
    <div className="lo-ws-table-wrap">
      <table className="lo-ws-table">
        <thead><tr>{preview.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
        <tbody>
          {preview.rows.map((row, rowIndex) => (
            <tr key={`row-${rowIndex}`}>{row.map((cell, cellIndex) => <td key={`${rowIndex}-${cellIndex}`}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ConfirmImportForm({ preview, onConfirmImport }: {
  preview: StatementImportPreview;
  onConfirmImport?: ((confirmation: ImportConfirmation) => void) | undefined;
}) {
  const [moneyOutColumn, setMoneyOutColumn] = useState('');
  const [currency, setCurrency] = useState('');
  const [columnsConfirmed, setColumnsConfirmed] = useState(false);
  const importReady = moneyOutColumn !== '' && /^[A-Z]{3}$/.test(currency) && columnsConfirmed;

  return (
    <>
      <p className="lo-ws-warning">Confirm which column is money out, and the currency.</p>
      <label className="lo-ws-field">
        Money out column
        <select value={moneyOutColumn} onChange={(event) => {
          setMoneyOutColumn(event.target.value);
          setColumnsConfirmed(false);
        }}>
          <option value="">Choose a column</option>
          {preview.columns.map((column) => <option key={column} value={column}>{column}</option>)}
        </select>
      </label>
      <label className="lo-ws-field">
        Currency
        <input value={currency} maxLength={3} placeholder="Three-letter code" onChange={(event) => {
          setCurrency(event.target.value.toUpperCase());
          setColumnsConfirmed(false);
        }} />
      </label>
      <label>
        <input type="checkbox" checked={columnsConfirmed} onChange={(event) => setColumnsConfirmed(event.target.checked)} />
        I confirm the money-out column and currency
      </label>
      <div><button type="button" disabled={!importReady} onClick={() => onConfirmImport?.({ moneyOutColumn, currency })}>Continue import</button></div>
    </>
  );
}

function StatementImportCard({ preview, onConfirmImport, onImportFile }: {
  preview: StatementImportPreview | null;
  onConfirmImport?: ((confirmation: ImportConfirmation) => void) | undefined;
  onImportFile?: ((file: File) => void) | undefined;
}) {
  return (
    <WorkspaceCard title="Statement import">
      <label className="lo-ws-field">
        Statement PDF or CSV, or a receipt
        <input type="file" accept=".csv,.pdf,image/*" onChange={(event) => {
          const file = event.target.files?.[0];
          if (file !== undefined) onImportFile?.(file);
        }} />
      </label>
      {preview === null ? <p>No statement file is selected. Choose a file or enter rows manually.</p> : (
        <>
          <p>{preview.fileName}</p>
          <ImportPreviewTable preview={preview} />
          <ConfirmImportForm preview={preview} onConfirmImport={onConfirmImport} />
        </>
      )}
    </WorkspaceCard>
  );
}

function EvidenceMatchCard({ obligation, entries, onMatchCredit }: {
  obligation: FinanceObligation;
  entries: readonly FinanceLedgerEntry[];
  onMatchCredit?: ((entryId: string) => void) | undefined;
}) {
  return (
    <WorkspaceCard title="Evidence match">
      <p><Masked>{obligation.counterparty}</Masked>: expected <Masked>{displayMoney(obligation.due)}</Masked> by {obligation.expectedDate}</p>
      {entries.filter((entry) => entry.direction === 'credit').map((entry) => (
        <div key={entry.id}>
          <p>{entry.description}: <Masked>{displayMoney(entry.amount)}</Masked> on {entry.at} ({entry.state}; {entry.hasReceipt ? 'receipt attached' : 'no receipt'})</p>
          {entry.state === 'posted' ? <button type="button" onClick={() => onMatchCredit?.(entry.id)}>Match this credit</button> : null}
        </div>
      ))}
      <p className="lo-ws-muted">Only posted credits can be matched.</p>
      <p className="lo-ws-muted">A matching amount alone cannot close a case.</p>
    </WorkspaceCard>
  );
}

function TimelineCard({ timeline }: { timeline: readonly { at: string; label: string }[] }) {
  return (
    <WorkspaceCard title="Timeline">
      <ol>{timeline.map((item) => <li key={`${item.at}-${item.label}`}>{item.at}: {item.label}</li>)}</ol>
    </WorkspaceCard>
  );
}

function LedgerStateSection({ entries, state, title }: { entries: readonly FinanceLedgerEntry[]; state: LedgerEntryState; title: string }) {
  const matching = entries.filter((entry) => entry.state === state);
  return (
    <section data-testid={`ledger-state-${state}`}>
      <h3>{title}</h3>
      {matching.length === 0 ? <p>No entries.</p> : (
        <ul>{matching.map((entry) => <li key={entry.id}>{entry.description}: <Masked>{displayMoney(entry.amount)}</Masked></li>)}</ul>
      )}
    </section>
  );
}

function ClosureControls({ obligation, onCloseCase }: {
  obligation: FinanceObligation;
  onCloseCase?: ((closure: RecoveryClosure) => void) | undefined;
}) {
  const [closureChoice, setClosureChoice] = useState<RecoveryClosure | ''>('');
  const allowed = closureChoice !== '' && closureAllowed(closureChoice, obligation.closureEvidence);
  return (
    <>
      <label className="lo-ws-field">
        Closure state
        <select value={closureChoice} onChange={(event) => setClosureChoice(event.target.value as RecoveryClosure)}>
          <option value="">Choose a closure</option>
          <option value="verified">Verified</option>
          <option value="owner_reported">Owner-reported</option>
          <option value="denied">Denied</option>
          <option value="withdrawn">Withdrawn</option>
          <option value="unresolved">Unresolved</option>
        </select>
      </label>
      <button type="button" disabled={!allowed} onClick={() => { if (closureChoice !== '') onCloseCase?.(closureChoice); }}>Close the case</button>
    </>
  );
}

function ReconciliationCard({ obligation, entries, onCloseCase }: {
  obligation: FinanceObligation;
  entries: readonly FinanceLedgerEntry[];
  onCloseCase?: ((closure: RecoveryClosure) => void) | undefined;
}) {
  return (
    <WorkspaceCard title="Reconciliation">
      {LEDGER_STATES.map(({ state, title }) => <LedgerStateSection key={state} entries={entries} state={state} title={title} />)}
      <p data-testid="open-amount">Open amount: <Masked>{displayMoney(obligation.openAmount)}</Masked></p>
      <p>A refund is never promised.</p>
      <ClosureControls obligation={obligation} onCloseCase={onCloseCase} />
    </WorkspaceCard>
  );
}

function DuplicateEntryDetails({ entry, entryId }: { entry: FinanceLedgerEntry | undefined; entryId: string }) {
  if (entry === undefined) return <p>Entry not in the ledger: {entryId}</p>;
  return <p>{entry.description}: <Masked>{displayMoney(entry.amount)}</Masked> on {entry.at} ({entry.state})</p>;
}

function DuplicateReviewCard({ duplicates, entries, onResolveDuplicate }: {
  duplicates: FinanceData['possibleDuplicates'];
  entries: readonly FinanceLedgerEntry[];
  onResolveDuplicate?: ((duplicateId: string, resolution: 'confirmed_duplicate' | 'not_duplicate') => void) | undefined;
}) {
  return (
    <WorkspaceCard title="Duplicate review">
      {duplicates.length === 0 ? <p>No possible duplicates.</p> : duplicates.map((duplicate) => (
        <div key={duplicate.id} data-testid={`duplicate-${duplicate.id}`}>
          <h3>Possible duplicate</h3>
          <p>{duplicate.reason}</p>
          <DuplicateEntryDetails entry={entries.find((entry) => entry.id === duplicate.firstEntryId)} entryId={duplicate.firstEntryId} />
          <DuplicateEntryDetails entry={entries.find((entry) => entry.id === duplicate.secondEntryId)} entryId={duplicate.secondEntryId} />
          <div className="lo-ws-actions">
            <button type="button" onClick={() => onResolveDuplicate?.(duplicate.id, 'not_duplicate')}>Not a duplicate</button>
            <button type="button" onClick={() => onResolveDuplicate?.(duplicate.id, 'confirmed_duplicate')}>Confirm duplicate</button>
          </div>
        </div>
      ))}
    </WorkspaceCard>
  );
}

function FollowUpCard({ draft, onHandoffFollowUp }: {
  draft: string;
  onHandoffFollowUp?: ((text: string) => void) | undefined;
}) {
  return (
    <WorkspaceCard title="Follow-up draft">
      <div className="lo-ws-draft">{draft}</div>
      <button type="button" onClick={() => onHandoffFollowUp?.(draft)}>Hand off follow-up draft</button>
      <p className="lo-ws-muted">The draft is handed off. It is never sent by the app.</p>
    </WorkspaceCard>
  );
}

export function FinanceWorkspace({
  state = 'ready',
  data,
  errorMessage,
  emptyMessage,
  onConfirmImport,
  onImportFile,
  onMatchCredit,
  onResolveDuplicate,
  onHandoffFollowUp,
  onCloseCase,
}: FinanceWorkspaceProps) {
  return (
    <WorkspaceScreen title="Finance and recovery" state={state} errorMessage={errorMessage} emptyMessage={emptyMessage}>
      {data === undefined ? null : (
        <>
          <MonitorChip monitor={data.monitor} />
          <div className="lo-ws-grid">
            <StatementImportCard preview={data.importPreview} onConfirmImport={onConfirmImport} onImportFile={onImportFile} />
            <EvidenceMatchCard obligation={data.obligation} entries={data.ledgerEntries} onMatchCredit={onMatchCredit} />
            <TimelineCard timeline={data.timeline} />
            <ReconciliationCard obligation={data.obligation} entries={data.ledgerEntries} onCloseCase={onCloseCase} />
            <DuplicateReviewCard duplicates={data.possibleDuplicates} entries={data.ledgerEntries} onResolveDuplicate={onResolveDuplicate} />
            <FollowUpCard draft={data.followUpDraft} onHandoffFollowUp={onHandoffFollowUp} />
          </div>
        </>
      )}
    </WorkspaceScreen>
  );
}
