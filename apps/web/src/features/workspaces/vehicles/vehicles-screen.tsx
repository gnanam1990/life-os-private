import type { Money } from '@lifeos/contracts';
import { Masked } from '../../../components/ui/masked.js';
import { runningCostPerDistance } from '@lifeos/core';
import { useState } from 'react';
import { CardGrid, DataCard, EmptyLine, MoneyText, MonitorChip, WorkspaceScreenFrame, type ScreenStateProps, type WorkspaceMonitor } from '../../workspace-setup/screen-state.js';

export interface VehicleServiceOption {
  id: string;
  provider: string;
  amount: Money;
  terms: string;
}

export interface VehicleReminder {
  id: string;
  label: string;
  date: string;
}

export interface VehiclesWorkspaceScreenProps extends ScreenStateProps {
  monitor: WorkspaceMonitor;
  fuel: Money | null;
  service: Money | null;
  insurance: Money | null;
  distance: number;
  odometerConfirmed: boolean;
  serviceOptions: readonly VehicleServiceOption[];
  providerTerms: string;
  reminders: readonly VehicleReminder[];
  onAddDocuments?: () => void;
  onEnterUsage?: () => void;
  onCompareServiceOptions?: () => void;
  onConfirmMileage?: () => void;
  onDraftBooking?: (text: string) => void;
}

function RunningCost({ fuel, service, insurance, distance, odometerConfirmed }: { fuel: Money | null; service: Money | null; insurance: Money | null; distance: number; odometerConfirmed: boolean }) {
  if (!odometerConfirmed) return <p>Confirm the actual mileage before running cost is computed.</p>;
  if (fuel === null || service === null || insurance === null) return <EmptyLine>Add fuel, service and insurance figures.</EmptyLine>;
  const cost = runningCostPerDistance(fuel, service, insurance, distance);
  if (!cost.ok) return <p>Running cost cannot be computed from the stored figures.</p>;
  return <p><Masked>{cost.value.perUnit.toLocaleString('en-US')}</Masked> minor units per distance unit in {cost.value.currency}</p>;
}

function ServiceComparison({ options }: { options: readonly VehicleServiceOption[] }) {
  if (options.length === 0) return <EmptyLine>No service options entered.</EmptyLine>;
  return (
    <ul>
      {options.map((option) => (
        <li key={option.id}>
          {option.provider}: <MoneyText value={option.amount} /> — terms: {option.terms}
        </li>
      ))}
    </ul>
  );
}

function BookingDraft({ onDraftBooking }: { onDraftBooking?: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <div>
      <label>
        Booking draft <textarea aria-label="Booking draft" rows={4} value={text} onChange={(event) => setText(event.currentTarget.value)} />
      </label>
      <button type="button" disabled={text.trim().length === 0} onClick={() => onDraftBooking?.(text)}>Hand off the booking draft</button>
    </div>
  );
}

export function VehiclesWorkspaceScreen({
  monitor,
  fuel,
  service,
  insurance,
  distance,
  odometerConfirmed,
  serviceOptions,
  providerTerms,
  reminders,
  onAddDocuments,
  onEnterUsage,
  onCompareServiceOptions,
  onConfirmMileage,
  onDraftBooking,
  status = 'success',
  emptyText = 'Nothing is stored in Vehicles.',
  errorText,
  onRetry,
}: VehiclesWorkspaceScreenProps) {
  return (
    <WorkspaceScreenFrame title="Vehicles" status={status} emptyText={emptyText} {...(errorText !== undefined ? { errorText } : {})} {...(onRetry !== undefined ? { onRetry } : {})}>
      <p>Confirm the actual mileage. The provider's terms are shown from the document.</p>
      <MonitorChip monitor={monitor} />
      <button type="button" onClick={onAddDocuments}>Add insurance and service records</button>{' '}
      <button type="button" onClick={onEnterUsage}>Enter odometer and fuel</button>{' '}
      <button type="button" onClick={onCompareServiceOptions}>Compare service options</button>{' '}
      <button type="button" onClick={onConfirmMileage}>Confirm mileage</button>
      <CardGrid>
        <DataCard title="Running cost"><RunningCost fuel={fuel} service={service} insurance={insurance} distance={distance} odometerConfirmed={odometerConfirmed} /></DataCard>
        <DataCard title="Service comparison"><ServiceComparison options={serviceOptions} /></DataCard>
        <DataCard title="Reminder">
          {reminders.length === 0 ? <EmptyLine>No reminders set.</EmptyLine> : <ul>{reminders.map((reminder) => <li key={reminder.id}>{reminder.date} — {reminder.label}</li>)}</ul>}
        </DataCard>
        <DataCard title="Provider terms"><p>{providerTerms === '' ? 'No provider document stored.' : providerTerms}</p></DataCard>
        <DataCard title="Booking draft"><BookingDraft {...(onDraftBooking !== undefined ? { onDraftBooking } : {})} /></DataCard>
      </CardGrid>
    </WorkspaceScreenFrame>
  );
}
