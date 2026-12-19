import { Loading, Skeleton } from '../components/ui/feedback.js';
import { Lazy, lazyNamed } from '../lazy-route.js';
import type { Transport } from '../transport.js';

// The Approvals route. The inbox checks every action against the contract schemas (zod), so it
// loads as the page's content behind list-shaped skeletons, after the route has painted.
const ApprovalInbox = lazyNamed(() => import('../features/approvals/approval-inbox.js'), 'ApprovalInbox');

function InboxSkeleton() {
  return (
    <Loading label="Loading approvals">
      <Skeleton className="h-8 w-48 rounded-chip" />
      <Skeleton className="h-24 rounded-card" />
      <Skeleton className="h-24 rounded-card" />
    </Loading>
  );
}

export function ApprovalsView({ transport }: { transport: Transport }) {
  return (
    <Lazy fallback={<InboxSkeleton />}>
      <ApprovalInbox transport={transport} approverId="owner" previews={[]} />
    </Lazy>
  );
}
