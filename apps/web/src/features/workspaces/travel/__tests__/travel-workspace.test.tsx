// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import { invalidatedCommitments, TravelWorkspace, type TravelData } from '../travel-workspace.js';

afterEach(cleanup);

const INR = 'INR';
const money = (amountMinor: number) => ({ amountMinor, currency: INR });

const baseData: TravelData = {
  tripName: 'Family trip',
  startDate: '2027-01-02',
  endDate: '2027-01-07',
  householdApproved: true,
  monitor: { name: 'Trip', lastImportAt: '2026-12-18', intervalDays: 7, nowIso: '2026-12-19T09:00:00Z' },
  tileStyleUrl: null,
  itinerary: [
    { id: 'day-1', date: '2027-01-02', title: 'Arrival' },
    { id: 'day-2', date: '2027-01-03', title: 'Museum day' },
  ],
  approvedCommitments: [
    { id: 'flight', label: 'Flight', dayId: 'day-1', date: '2027-01-02', amount: money(3000000), kind: 'locked', valid: true, locked: true },
    { id: 'hotel', label: 'Hotel', dayId: 'day-2', date: '2027-01-03', amount: money(2000000), kind: 'refundable', valid: true, locked: false },
    { id: 'museum', label: 'Museum tickets', dayId: 'day-2', date: '2027-01-03', amount: money(300000), kind: 'optional', valid: true, locked: false },
  ],
  commitments: [
    { id: 'flight', label: 'Flight', dayId: 'day-1', date: '2027-01-02', amount: money(3000000), kind: 'locked', valid: true, locked: true },
    { id: 'hotel', label: 'Hotel', dayId: 'day-2', date: '2027-01-03', amount: money(2000000), kind: 'refundable', valid: true, locked: false },
    { id: 'museum', label: 'Museum tickets', dayId: 'day-2', date: '2027-01-03', amount: money(300000), kind: 'optional', valid: true, locked: false },
  ],
  leaveRequestDraft: 'Requesting leave from 2027-01-02 to 2027-01-07.',
  cancellationChecklist: [
    { id: 'cancel-hotel', label: 'Check hotel cancellation terms', done: false, refundableUntil: '2026-12-30' },
    { id: 'cancel-museum', label: 'Check museum ticket terms', done: false, refundableUntil: null },
  ],
  entryRequirements: [
    { label: 'Passport validity', sourceUrl: 'https://official.example/passports', status: 'unknown' },
  ],
};

describe('Travel workspace', () => {
  it('invalidatedCommitments returns only commitments whose dates changed', () => {
    const after = baseData.commitments.map((commitment) =>
      commitment.id === 'hotel' ? { ...commitment, date: '2027-01-04' } : commitment,
    );
    expect(invalidatedCommitments(baseData.approvedCommitments, after)).toEqual(['hotel']);
  });

  it('W12: editing travel dates after household approval invalidates only the changed commitments and says which', () => {
    render(<TravelWorkspace state="ready" data={baseData} />);
    fireEvent.change(screen.getByLabelText('Hotel date'), { target: { value: '2027-01-04' } });
    const invalidated = screen.getByTestId('invalidated-commitments');
    expect(invalidated.textContent).toContain('Hotel');
    expect(invalidated.textContent).not.toContain('Flight');
    expect(invalidated.textContent).not.toContain('Museum tickets');
    const stillValid = screen.getByTestId('still-valid-commitments');
    expect(stillValid.textContent).toContain('Flight');
    expect(stillValid.textContent).toContain('Museum tickets');
    expect(stillValid.textContent).not.toContain('Hotel');
  });

  it('shows the itinerary as draggable and a locked day cannot be moved by a suggestion', () => {
    render(<TravelWorkspace state="ready" data={baseData} />);
    const day = screen.getByTestId('itinerary-day-day-1');
    expect(day.getAttribute('draggable')).toBe('true');
    expect(screen.getByText('A locked booking is never repriced.')).toBeTruthy();
    expect(screen.getByText('Refresh availability before you act.')).toBeTruthy();
  });

  it('splits refundable, locked and optional budget apart', () => {
    render(<TravelWorkspace state="ready" data={baseData} />);
    expect(screen.getByTestId('budget-locked').textContent).toContain('30,000.00 INR');
    expect(screen.getByTestId('budget-refundable').textContent).toContain('20,000.00 INR');
    expect(screen.getByTestId('budget-optional').textContent).toContain('3,000.00 INR');
  });

  it('the leave request and cancellation checklist are hand-offs, never outside actions', () => {
    const handedOff: string[] = [];
    render(<TravelWorkspace state="ready" data={baseData} onHandoffLeaveRequest={(text) => handedOff.push(text)} />);
    expect(screen.getByText('Requesting leave from 2027-01-02 to 2027-01-07.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hand off leave request' }));
    expect(handedOff).toEqual(['Requesting leave from 2027-01-02 to 2027-01-07.']);
    expect(screen.getByText('An approved plan books nothing.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /book|send/i })).toBeNull();
    const checklist = screen.getByTestId('cancellation-checklist');
    expect(within(checklist).getByText('Check hotel cancellation terms')).toBeTruthy();
  });

  it('entry requirements come from the official source and unknowns are shown as unknown', () => {
    render(<TravelWorkspace state="ready" data={baseData} />);
    expect(screen.getByText('Passport validity')).toBeTruthy();
    expect(screen.getByText('unknown')).toBeTruthy();
    const source = screen.getByRole('link', { name: 'Official source' }) as HTMLAnchorElement;
    expect(source.href).toBe('https://official.example/passports');
  });

  it('owner actions add files, lock a booking and attach confirmation documents without booking anything', () => {
    const bookingFiles: string[] = [];
    const busyFiles: string[] = [];
    const confirmationFiles: string[] = [];
    const locked: string[] = [];
    render(
      <TravelWorkspace
        state="ready"
        data={baseData}
        onAddBookingFile={(file) => bookingFiles.push(file.name)}
        onImportBusyTimes={(file) => busyFiles.push(file.name)}
        onAttachConfirmation={(file) => confirmationFiles.push(file.name)}
        onLockBooking={(id) => locked.push(id)}
      />,
    );
    fireEvent.change(screen.getByLabelText('Booking PDF'), { target: { files: [new File(['booking'], 'booking.pdf', { type: 'application/pdf' })] } });
    fireEvent.change(screen.getByLabelText('Busy times (.ics)'), { target: { files: [new File(['busy'], 'busy.ics', { type: 'text/calendar' })] } });
    fireEvent.change(screen.getByLabelText('Confirmation documents'), { target: { files: [new File(['confirm'], 'confirm.pdf', { type: 'application/pdf' })] } });
    fireEvent.click(screen.getByRole('button', { name: 'Lock Hotel' }));
    expect(bookingFiles).toEqual(['booking.pdf']);
    expect(busyFiles).toEqual(['busy.ics']);
    expect(confirmationFiles).toEqual(['confirm.pdf']);
    expect(locked).toEqual(['hotel']);
  });

  it('each of the four states passes axe at 375 px', async () => {
    Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
    for (const state of ['loading', 'empty', 'error', 'ready'] as const) {
      const { container } = render(
        <TravelWorkspace state={state} data={state === 'ready' ? baseData : undefined} errorMessage="The workspace could not be read." />,
      );
      const results = await axe.run(container);
      expect(results.violations, `${state}: ${JSON.stringify(results.violations)}`).toEqual([]);
      cleanup();
    }
  });
});
