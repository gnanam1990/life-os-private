import { CardGrid, DataCard, EmptyLine, MonitorChip, WorkspaceScreenFrame, type ScreenStateProps, type WorkspaceMonitor } from '../../workspace-setup/screen-state.js';

export interface PersonalDocument {
  id: string;
  title: string;
  kind: 'identity' | 'contract' | 'bill';
  expiryDate: string | null;
  officialPageUrl: string | null;
  identityNumber?: string;
  reminderAt: string | null;
  attachedNewDocument: boolean;
  markedLapsed: boolean;
}

export interface PersonalWorkspaceScreenProps extends ScreenStateProps {
  monitor: WorkspaceMonitor;
  documents: readonly PersonalDocument[];
  onAddDocument?: () => void;
  onConfirmDates?: (id: string) => void;
  onAddOfficialPage?: (id: string) => void;
  onSetReminder?: (id: string) => void;
  onMarkLapsed?: (id: string) => void;
}

function maskIdentityNumber(value: string): string {
  return value.length > 4 ? `••••${value.slice(-4)}` : '••••';
}

function documentState(document: PersonalDocument): string {
  if (document.attachedNewDocument) return 'New document attached';
  if (document.markedLapsed) return 'Marked lapsed';
  return 'Open';
}

function officialPageUrlOrNull(value: string | null): string | null {
  if (value === null) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function DocumentRow({ document, onConfirmDates, onAddOfficialPage, onSetReminder, onMarkLapsed }: { document: PersonalDocument; onConfirmDates?: (id: string) => void; onAddOfficialPage?: (id: string) => void; onSetReminder?: (id: string) => void; onMarkLapsed?: (id: string) => void }) {
  const officialPageUrl = officialPageUrlOrNull(document.officialPageUrl);
  return (
    <li>
      <strong>{document.title}</strong> — expires {document.expiryDate ?? 'unknown'} — {documentState(document)}{' '}
      {document.identityNumber !== undefined ? <span>Identity number {maskIdentityNumber(document.identityNumber)}. </span> : null}
      {officialPageUrl !== null ? <a href={officialPageUrl}>Original renewal page</a> : <span>Add the official renewal page. </span>}{' '}
      {document.kind === 'identity' ? <span>Identity documents use fixed views only. </span> : null}
      {document.reminderAt !== null ? <span>Reminder {document.reminderAt}. </span> : null}
      <button type="button" onClick={() => onConfirmDates?.(document.id)}>Confirm the dates</button>{' '}
      <button type="button" onClick={() => onAddOfficialPage?.(document.id)}>Add official renewal page</button>{' '}
      <button type="button" onClick={() => onSetReminder?.(document.id)}>Set a reminder</button>{' '}
      <button type="button" onClick={() => onMarkLapsed?.(document.id)}>Mark as lapsed</button>
    </li>
  );
}

function RenewalTimeline({ documents, actions }: { documents: readonly PersonalDocument[]; actions: Omit<PersonalWorkspaceScreenProps, 'documents' | 'status' | 'emptyText' | 'errorText' | 'onRetry' | 'onAddDocument' | 'monitor' | 'loadingText'> }) {
  if (documents.length === 0) return <EmptyLine>No documents or contracts are tracked.</EmptyLine>;
  const sorted = [...documents].sort((a, b) => (a.expiryDate ?? '9999').localeCompare(b.expiryDate ?? '9999'));
  return (
    <ol>
      {sorted.map((document) => (
        <DocumentRow key={document.id} document={document} {...actions} />
      ))}
    </ol>
  );
}

function MissingDocuments({ documents }: { documents: readonly PersonalDocument[] }) {
  const missing = documents.filter((document) => !document.attachedNewDocument && !document.markedLapsed);
  if (missing.length === 0) return <EmptyLine>No missing documents.</EmptyLine>;
  return <ul>{missing.map((document) => <li key={document.id}>{document.title}: renewal not complete</li>)}</ul>;
}

export function PersonalWorkspaceScreen({
  monitor,
  documents,
  onAddDocument,
  onConfirmDates,
  onAddOfficialPage,
  onSetReminder,
  onMarkLapsed,
  status = 'success',
  emptyText = 'Nothing is stored in Personal and documents.',
  errorText,
  onRetry,
}: PersonalWorkspaceScreenProps) {
  const actions = {
    ...(onConfirmDates !== undefined ? { onConfirmDates } : {}),
    ...(onAddOfficialPage !== undefined ? { onAddOfficialPage } : {}),
    ...(onSetReminder !== undefined ? { onSetReminder } : {}),
    ...(onMarkLapsed !== undefined ? { onMarkLapsed } : {}),
  };
  return (
    <WorkspaceScreenFrame title="Personal and documents" status={status} emptyText={emptyText} {...(errorText !== undefined ? { errorText } : {})} {...(onRetry !== undefined ? { onRetry } : {})}>
      <p>An identity number is masked on screen and never enters a model prompt.</p>
      <MonitorChip monitor={monitor} />
      <button type="button" onClick={onAddDocument}>Add a PDF or photo</button>
      <CardGrid>
        <DataCard title="Renewal timeline"><RenewalTimeline documents={documents} actions={actions} /></DataCard>
        <DataCard title="Missing document list"><MissingDocuments documents={documents} /></DataCard>
        <DataCard title="Reminders">
          {documents.some((document) => document.reminderAt !== null) ? (
            <ul>{documents.filter((document) => document.reminderAt !== null).map((document) => <li key={document.id}>{document.reminderAt} — {document.title}</li>)}</ul>
          ) : (
            <EmptyLine>No reminders set.</EmptyLine>
          )}
        </DataCard>
      </CardGrid>
    </WorkspaceScreenFrame>
  );
}
