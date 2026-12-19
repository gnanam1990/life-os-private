import { ValueLabel } from '../../../components/value-label.js';
import { CardGrid, DataCard, EmptyLine, WorkspaceScreenFrame, type ScreenStateProps } from '../../workspace-setup/screen-state.js';

export interface HealthAppointment {
  id: string;
  title: string;
  at: string;
}

export interface HealthDocumentItem {
  id: string;
  label: string;
  done: boolean;
}

export interface HealthReminder {
  id: string;
  label: string;
  at: string;
  done: boolean;
}

export interface HealthWorkspaceScreenProps extends ScreenStateProps {
  appointments: readonly HealthAppointment[];
  documents: readonly HealthDocumentItem[];
  reminders: readonly HealthReminder[];
  onEnterAppointment?: () => void;
  onTickDocument?: (id: string) => void;
  onSetReminder?: () => void;
  onMarkDone?: (id: string) => void;
}

function AppointmentTimeline({ appointments }: { appointments: readonly HealthAppointment[] }) {
  if (appointments.length === 0) return <EmptyLine>No appointments entered.</EmptyLine>;
  return (
    <ol>
      {appointments.map((appointment) => (
        <li key={appointment.id}>
          {appointment.at} — {appointment.title} <ValueLabel label="owner-entered" />
        </li>
      ))}
    </ol>
  );
}

function DocumentChecklist({ documents, onTickDocument }: { documents: readonly HealthDocumentItem[]; onTickDocument?: (id: string) => void }) {
  if (documents.length === 0) return <EmptyLine>No documents on the checklist.</EmptyLine>;
  return (
    <ul>
      {documents.map((document) => (
        <li key={document.id}>
          <label>
            <input type="checkbox" checked={document.done} onChange={() => onTickDocument?.(document.id)} readOnly={onTickDocument === undefined} />{' '}
            {document.label}
          </label>
        </li>
      ))}
    </ul>
  );
}

function ReminderList({ reminders, onMarkDone }: { reminders: readonly HealthReminder[]; onMarkDone?: (id: string) => void }) {
  if (reminders.length === 0) return <EmptyLine>No reminders set.</EmptyLine>;
  return (
    <ul>
      {reminders.map((reminder) => (
        <li key={reminder.id}>
          {reminder.at} — {reminder.label} {reminder.done ? 'Done' : 'Open'}{' '}
          {!reminder.done ? (
            <button type="button" onClick={() => onMarkDone?.(reminder.id)}>
              Mark done
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function HealthWorkspaceScreen({
  appointments,
  documents,
  reminders,
  onEnterAppointment,
  onTickDocument,
  onSetReminder,
  onMarkDone,
  status = 'success',
  emptyText = 'Nothing is entered in Health.',
  errorText,
  onRetry,
}: HealthWorkspaceScreenProps) {
  return (
    <WorkspaceScreenFrame title="Health" status={status} emptyText={emptyText} {...(errorText !== undefined ? { errorText } : {})} {...(onRetry !== undefined ? { onRetry } : {})}>
      <div data-testid="health-fixed-view">
        <p>Health uses no model and no outside lookup.</p>
        <p>Everything here is owner-entered. The workspace is optional and isolated, and it is never used for learning.</p>
        <CardGrid>
          <DataCard title="Private appointment timeline">
            <AppointmentTimeline appointments={appointments} />
            <button type="button" onClick={onEnterAppointment}>
              Enter an appointment
            </button>
          </DataCard>
          <DataCard title="Document checklist">
            <DocumentChecklist documents={documents} {...(onTickDocument !== undefined ? { onTickDocument } : {})} />
          </DataCard>
          <DataCard title="Reminders">
            <ReminderList reminders={reminders} {...(onMarkDone !== undefined ? { onMarkDone } : {})} />
            <button type="button" onClick={onSetReminder}>
              Set a reminder
            </button>
          </DataCard>
        </CardGrid>
      </div>
    </WorkspaceScreenFrame>
  );
}
