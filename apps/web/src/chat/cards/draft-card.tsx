import { CardFailed, CardSkeleton, FormCard, StatusCard } from '../../components/ui/card-templates.js';
import { ConnectedDraftStudio } from '../../features/drafts/connected-studio.js';
import { LEGACY_BODY } from '../legacy-body.js';
import { useThreadContext } from '../thread-context.js';
import type { CardPart } from '../types.js';
import { useCaseRecord } from './use-record.js';

// The draft card (CHAT-UI 2, draft_form): the existing draft studio inside a form card, with
// the host's drafting endpoints, so its preview names the endpoint and shows the exact text
// before anything is sent. The hand-off is recorded on the thread's case; a thread without a
// case says so instead of showing a studio whose hand-off could not be kept.

export function DraftCard({ part }: { part: CardPart }) {
  const { transport, workspaces } = useThreadContext();
  const state = useCaseRecord((p) => p.case);
  if (part.ref.kind !== 'case' || state.state === 'gone') {
    return <StatusCard kind="info" sentence="A draft's hand-off is kept with a case. Open a case in this conversation, then ask for the draft again." />;
  }
  if (state.state === 'loading') return <CardSkeleton template="form" />;
  if (state.state === 'error') return <CardFailed onRetry={state.reload} detail={state.message} />;
  const theCase = state.record;
  const route = workspaces.find((w) => w.id === theCase.workspaceId)?.modelRoute;
  return (
    <FormCard heading="Draft a message">
      <div className={LEGACY_BODY}>
        <ConnectedDraftStudio transport={transport} caseId={theCase.id} initialSourceText={theCase.objective} workspaceRoute={route} />
      </div>
    </FormCard>
  );
}
