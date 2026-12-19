import type { Money } from '@lifeos/contracts';
import { subtract } from '@lifeos/core';
import { CardGrid, DataCard, EmptyLine, MinorUnits, MoneyText, MonitorChip, WorkspaceScreenFrame, type ScreenStateProps, type WorkspaceMonitor } from '../../workspace-setup/screen-state.js';

export interface EducationDate {
  id: string;
  label: string;
  date: string;
  source: string;
}

export interface StudyBlock {
  id: string;
  label: string;
  start: string;
  end: string;
}

export interface CourseOption {
  id: string;
  name: string;
  amount: Money;
  source: string;
}

export interface EducationWorkspaceScreenProps extends ScreenStateProps {
  monitor: WorkspaceMonitor;
  dates: readonly EducationDate[];
  studyBlocks: readonly StudyBlock[];
  courses: readonly CourseOption[];
  fundingTarget: Money;
  fundingSaved: Money;
  feeReceiptAttached: boolean;
  onAddNotice?: () => void;
  onAddCourseDetails?: () => void;
  onAddExamDate?: () => void;
  onPlanFunding?: () => void;
  onAttachReceipt?: () => void;
}

function FundingPlan({ target, saved, receiptAttached }: { target: Money; saved: Money; receiptAttached: boolean }) {
  const gap = subtract(target, saved);
  return (
    <div>
      {gap.ok ? <p><MinorUnits value={Math.abs(gap.value.amountMinor)} suffix={gap.value.amountMinor < 0 ? 'surplus' : 'remaining'} /></p> : <p>Currency mismatch in the funding plan.</p>}
      <p>Target <MoneyText value={target} />; saved <MoneyText value={saved} />.</p>
      <p>{receiptAttached ? 'Fee receipt attached.' : 'No fee receipt attached.'}</p>
    </div>
  );
}

function CourseComparison({ courses }: { courses: readonly CourseOption[] }) {
  if (courses.length === 0) return <EmptyLine>No courses entered.</EmptyLine>;
  return (
    <ul>
      {courses.map((course) => (
        <li key={course.id}>
          {course.name}: <MoneyText value={course.amount} /> — source: {course.source}
        </li>
      ))}
    </ul>
  );
}

export function EducationWorkspaceScreen({
  monitor,
  dates,
  studyBlocks,
  courses,
  fundingTarget,
  fundingSaved,
  feeReceiptAttached,
  onAddNotice,
  onAddCourseDetails,
  onAddExamDate,
  onPlanFunding,
  onAttachReceipt,
  status = 'success',
  emptyText = 'Nothing is stored in Education.',
  errorText,
  onRetry,
}: EducationWorkspaceScreenProps) {
  return (
    <WorkspaceScreenFrame title="Education" status={status} emptyText={emptyText} {...(errorText !== undefined ? { errorText } : {})} {...(onRetry !== undefined ? { onRetry } : {})}>
      <p>Confirm dates with the source. Student records stay private.</p>
      <MonitorChip monitor={monitor} />
      <button type="button" onClick={onAddNotice}>Add fee notices</button>{' '}
      <button type="button" onClick={onAddCourseDetails}>Add course details</button>{' '}
      <button type="button" onClick={onAddExamDate}>Add exam dates</button>{' '}
      <button type="button" onClick={onPlanFunding}>Plan funding</button>{' '}
      <button type="button" onClick={onAttachReceipt}>Attach a fee receipt</button>
      <CardGrid>
        <DataCard title="Calendar">
          {dates.length === 0 ? <EmptyLine>No education dates entered.</EmptyLine> : <ul>{dates.map((item) => <li key={item.id}>{item.date} — {item.label} — source: {item.source}</li>)}</ul>}
        </DataCard>
        <DataCard title="Study blocks">
          {studyBlocks.length === 0 ? <EmptyLine>No study blocks planned.</EmptyLine> : <ul>{studyBlocks.map((block) => <li key={block.id}>{block.start} to {block.end} — {block.label}</li>)}</ul>}
        </DataCard>
        <DataCard title="Comparison"><CourseComparison courses={courses} /></DataCard>
        <DataCard title="Funding plan"><FundingPlan target={fundingTarget} saved={fundingSaved} receiptAttached={feeReceiptAttached} /></DataCard>
      </CardGrid>
    </WorkspaceScreenFrame>
  );
}
