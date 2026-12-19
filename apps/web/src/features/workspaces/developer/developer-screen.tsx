import { useState } from 'react';
import { CardGrid, DataCard, EmptyLine, WorkspaceScreenFrame, type ScreenStateProps } from '../../workspace-setup/screen-state.js';

export interface DeveloperProposal {
  text: string;
  capturedAt: string;
  verdictRecordedAt: string | null;
}

export interface Contradiction {
  id: string;
  label: string;
}

export interface DeveloperWorkspaceScreenProps extends ScreenStateProps {
  repositoryChosen: boolean;
  diffFiles: readonly string[];
  proposal: DeveloperProposal | null;
  contradictions: readonly Contradiction[];
  verdict: 'accept' | 'change' | 'reject' | 'defer' | null;
  outcomeChecked: boolean;
  onChooseRepository?: () => void;
  onCaptureProposal?: (text: string) => void;
  onRecordVerdict?: (verdict: 'accept' | 'change' | 'reject' | 'defer') => void;
  onCheckOutcome?: () => void;
}

function DiffSummary({ repositoryChosen, diffFiles }: { repositoryChosen: boolean; diffFiles: readonly string[] }) {
  if (!repositoryChosen) return <EmptyLine>Choose a local repository. It is read only.</EmptyLine>;
  if (diffFiles.length === 0) return <EmptyLine>No changed files are stored for the proposal.</EmptyLine>;
  return <ul>{diffFiles.map((file) => <li key={file}>{file}</li>)}</ul>;
}

function ProposalCapture({ proposal, onCaptureProposal }: { proposal: DeveloperProposal | null; onCaptureProposal?: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <div>
      {proposal === null ? (
        <>
          <label>
            Proposal before the verdict <textarea aria-label="Proposal before the verdict" rows={4} value={text} onChange={(event) => setText(event.currentTarget.value)} />
          </label>
          <button type="button" disabled={text.trim().length === 0} onClick={() => onCaptureProposal?.(text)}>Capture the proposal</button>
        </>
      ) : (
        <p>
          {proposal.text} — captured at {proposal.capturedAt}; {proposal.verdictRecordedAt === null ? 'sealed before the verdict' : `verdict recorded at ${proposal.verdictRecordedAt}`}
        </p>
      )}
    </div>
  );
}

function VerdictPanel({ proposalCaptured, verdict, outcomeChecked, onRecordVerdict, onCheckOutcome }: { proposalCaptured: boolean; verdict: DeveloperWorkspaceScreenProps['verdict']; outcomeChecked: boolean; onRecordVerdict?: (verdict: 'accept' | 'change' | 'reject' | 'defer') => void; onCheckOutcome?: () => void }) {
  // The owner's proposal is sealed before any verdict, so a verdict cannot be recorded until it is captured.
  return (
    <div>
      <p>Verdict: {verdict ?? 'not recorded'}. Outcome: {outcomeChecked ? 'checked' : 'not checked yet'}.</p>
      {proposalCaptured ? null : <p>Capture the proposal before recording a verdict.</p>}
      {(['accept', 'change', 'reject', 'defer'] as const).map((item) => (
        <button key={item} type="button" disabled={!proposalCaptured} onClick={() => (proposalCaptured ? onRecordVerdict?.(item) : undefined)}>Record {item}</button>
      ))}{' '}
      <button type="button" onClick={onCheckOutcome}>Check the outcome later</button>
    </div>
  );
}

export function DeveloperWorkspaceScreen({
  repositoryChosen,
  diffFiles,
  proposal,
  contradictions,
  verdict,
  outcomeChecked,
  onChooseRepository,
  onCaptureProposal,
  onRecordVerdict,
  onCheckOutcome,
  status = 'success',
  emptyText = 'Nothing is stored in Developer and research.',
  errorText,
  onRetry,
}: DeveloperWorkspaceScreenProps) {
  return (
    <WorkspaceScreenFrame title="Developer and research" status={status} emptyText={emptyText} {...(errorText !== undefined ? { errorText } : {})} {...(onRetry !== undefined ? { onRetry } : {})}>
      <p>Repositories are read only at first. The draft pull request remains a draft the owner opens; the app opens none itself.</p>
      <button type="button" onClick={onChooseRepository}>Choose a local repository</button>
      <CardGrid>
        <DataCard title="Diff summary"><DiffSummary repositoryChosen={repositoryChosen} diffFiles={diffFiles} /></DataCard>
        <DataCard title="Judgement capture"><ProposalCapture proposal={proposal} {...(onCaptureProposal !== undefined ? { onCaptureProposal } : {})} /></DataCard>
        <DataCard title="Contradiction list">
          {contradictions.length === 0 ? <EmptyLine>No contradiction found in the stored evidence.</EmptyLine> : <ul>{contradictions.map((item) => <li key={item.id}>{item.label}</li>)}</ul>}
        </DataCard>
        <DataCard title="Staged draft pull request">
          <p>No pull request is opened by the app.</p>
          <VerdictPanel proposalCaptured={proposal !== null} verdict={verdict} outcomeChecked={outcomeChecked} {...(onRecordVerdict !== undefined ? { onRecordVerdict } : {})} {...(onCheckOutcome !== undefined ? { onCheckOutcome } : {})} />
        </DataCard>
      </CardGrid>
    </WorkspaceScreenFrame>
  );
}
