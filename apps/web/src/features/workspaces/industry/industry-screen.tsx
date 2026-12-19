import { useState } from 'react';
import { ValueLabel } from '../../../components/value-label.js';
import type { Money } from '@lifeos/contracts';
import { downtimeCost, fitCheck, type FitAxis } from '@lifeos/core';
import { CardGrid, DataCard, EmptyLine, MoneyText, MonitorChip, WorkspaceScreenFrame, type ScreenStateProps, type WorkspaceMonitor } from '../../workspace-setup/screen-state.js';

export interface IndustryPart {
  id: string;
  name: string;
  specification: string;
}

export interface IndustryReading {
  id: string;
  label: string;
  value: number;
  unit: string;
  expectedUnit: string;
  observedAt: string;
  staleAfterMinutes?: number;
}

export interface MaintenanceItem {
  id: string;
  task: string;
  dueDate: string;
}

export interface IndustrySignOff {
  reviewer: string;
  mountingChecked: boolean;
  voltageChecked: boolean;
  capacityChecked: boolean;
  certificationChecked: boolean;
  at: string;
}

export interface IndustryWorkspaceScreenProps extends ScreenStateProps {
  monitor: WorkspaceMonitor;
  parts: readonly IndustryPart[];
  lossPerDay: Money | null;
  downtimeDays: { low: number; base: number; high: number };
  axes: readonly FitAxis[];
  readings: readonly IndustryReading[];
  maintenance: readonly MaintenanceItem[];
  signOff: IndustrySignOff | null;
  nowIso: string;
  onImportRegister?: () => void;
  onEnterLossPerDay?: () => void;
  onDraftQuoteRequest?: () => void;
  onHandoffQuoteRequest?: (text: string) => void;
  onEnterMeasurements?: () => void;
  onRecordSignOff?: () => void;
}

const DEFAULT_STALE_MINUTES = 60;

function readingUncertainty(reading: IndustryReading, nowIso: string): 'stale time' | 'wrong unit' | null {
  if (reading.unit !== reading.expectedUnit) return 'wrong unit';
  const staleAfter = reading.staleAfterMinutes ?? DEFAULT_STALE_MINUTES;
  const ageMinutes = (Date.parse(nowIso) - Date.parse(reading.observedAt)) / 60000;
  if (Number.isNaN(ageMinutes)) return 'stale time';
  return ageMinutes > staleAfter ? 'stale time' : null;
}

function PartsShortlist({ parts }: { parts: readonly IndustryPart[] }) {
  if (parts.length === 0) return <EmptyLine>No parts shortlisted.</EmptyLine>;
  return (
    <ul>
      {parts.map((part) => (
        <li key={part.id}>
          {part.name} — {part.specification}
        </li>
      ))}
    </ul>
  );
}

function DowntimeCalculator({ lossPerDay, downtimeDays }: { lossPerDay: Money | null; downtimeDays: { low: number; base: number; high: number } }) {
  if (lossPerDay === null) return <EmptyLine>Add the loss per day to see downtime cost.</EmptyLine>;
  const cost = downtimeCost(lossPerDay, downtimeDays);
  return (
    <ul>
      <li>Low: <MoneyText value={cost.low} /></li>
      <li>Base: <MoneyText value={cost.base} /></li>
      <li>High: <MoneyText value={cost.high} /></li>
    </ul>
  );
}

function FitCheckResult({ axes }: { axes: readonly FitAxis[] }) {
  const result = fitCheck(axes);
  const text = result === 'unknown_fit' ? 'Unknown fit' : result === 'fits' ? 'Fits' : 'Does not fit';
  return <p>{text}</p>;
}

function ReadingList({ readings, nowIso }: { readings: readonly IndustryReading[]; nowIso: string }) {
  if (readings.length === 0) return <EmptyLine>No readings entered.</EmptyLine>;
  return (
    <ul>
      {readings.map((reading) => {
        const uncertainty = readingUncertainty(reading, nowIso);
        return (
          <li key={reading.id}>
            {reading.label}: {reading.value} {reading.unit} <ValueLabel label={uncertainty === 'stale time' ? 'stale' : 'owner-entered'} time={reading.observedAt} />{' '}
            {uncertainty !== null ? (
              <strong>
                Uncertain reading. Ask for an inspection. <span>({uncertainty})</span>
              </strong>
            ) : (
              <span>Current for its stated interval</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function QuoteRequestDraft({ onHandoffQuoteRequest }: { onHandoffQuoteRequest?: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <div>
      <label>
        Quote request draft <textarea aria-label="Quote request draft" rows={5} value={text} onChange={(event) => setText(event.currentTarget.value)} />
      </label>
      <p>The draft is handed off. It is never sent by the app.</p>
      <button type="button" disabled={text.trim().length === 0} onClick={() => onHandoffQuoteRequest?.(text)}>Hand off the quote request draft</button>
    </div>
  );
}

function SignOffPanel({ signOff }: { signOff: IndustrySignOff | null }) {
  if (signOff === null) return <EmptyLine>No qualified-person sign-off recorded.</EmptyLine>;
  const rows = [
    ['Mounting', signOff.mountingChecked],
    ['Voltage', signOff.voltageChecked],
    ['Capacity', signOff.capacityChecked],
    ['Certification', signOff.certificationChecked],
  ] as const;
  return (
    <div>
      <p>Signed by {signOff.reviewer} at {signOff.at}</p>
      <ul>
        {rows.map(([label, checked]) => (
          <li key={label}>{label}: {checked ? 'checked' : 'not checked'}</li>
        ))}
      </ul>
    </div>
  );
}

export function IndustryWorkspaceScreen({
  monitor,
  parts,
  lossPerDay,
  downtimeDays,
  axes,
  readings,
  maintenance,
  signOff,
  nowIso,
  onImportRegister,
  onEnterLossPerDay,
  onDraftQuoteRequest,
  onHandoffQuoteRequest,
  onEnterMeasurements,
  onRecordSignOff,
  status = 'success',
  emptyText = 'Nothing is stored in Industry.',
  errorText,
  onRetry,
}: IndustryWorkspaceScreenProps) {
  return (
    <WorkspaceScreenFrame title="Industry" status={status} emptyText={emptyText} {...(errorText !== undefined ? { errorText } : {})} {...(onRetry !== undefined ? { onRetry } : {})}>
      <p>A qualified person checks compatibility.</p>
      <p>The app never commands equipment.</p>
      <MonitorChip monitor={monitor} />
      <button type="button" onClick={onImportRegister}>Import asset register, stock, quotes, log or readings</button>{' '}
      <button type="button" onClick={onEnterLossPerDay}>Enter the loss per day</button>{' '}
      <button type="button" onClick={onDraftQuoteRequest}>Draft a quote request</button>{' '}
      <button type="button" onClick={onEnterMeasurements}>Enter measurements</button>
      <CardGrid>
        <DataCard title="Parts shortlist"><PartsShortlist parts={parts} /></DataCard>
        <DataCard title="Downtime calculator"><DowntimeCalculator lossPerDay={lossPerDay} downtimeDays={downtimeDays} /></DataCard>
        <DataCard title="Quote request draft"><QuoteRequestDraft {...(onHandoffQuoteRequest !== undefined ? { onHandoffQuoteRequest } : {})} /></DataCard>
        <DataCard title="Numeric fit check"><FitCheckResult axes={axes} /></DataCard>
        <DataCard title="Readings"><ReadingList readings={readings} nowIso={nowIso} /></DataCard>
        <DataCard title="Service schedule">
          {maintenance.length === 0 ? <EmptyLine>No service tasks scheduled.</EmptyLine> : <ul>{maintenance.map((item) => <li key={item.id}>{item.dueDate} — {item.task}</li>)}</ul>}
        </DataCard>
        <DataCard title="Qualified-person sign-off">
          <SignOffPanel signOff={signOff} />
          <button type="button" onClick={onRecordSignOff}>Record a sign-off</button>
        </DataCard>
      </CardGrid>
    </WorkspaceScreenFrame>
  );
}
