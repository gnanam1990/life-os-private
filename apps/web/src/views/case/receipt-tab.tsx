import { AgentProgress, type AgentProgressStep } from '../../features/progress/agent-progress.js';
import { apiGet } from '../../api.js';
import { useLoad } from '../../use-load.js';
import { Receipt, type ReceiptCall } from '../receipt.js';
import type { CaseTabProps } from './case-data.js';

const DONE = new Set(['ok', 'success', 'done', 'succeeded']);

/** Each recorded outside call is one step of the work done for this case. */
export function stepsFromCalls(calls: readonly ReceiptCall[]): AgentProgressStep[] {
  return calls.map((c) => ({
    id: c.id,
    step: c.endpoint,
    owner: c.provider,
    source: c.destination,
    checkedAt: c.at,
    cost: c.billedCostUsd === null ? null : { amountMinor: Math.round(c.billedCostUsd * 100), currency: 'USD' },
    status: DONE.has(c.status) ? 'done' : 'blocked',
    blockedReason: DONE.has(c.status) ? null : c.status,
    safeRead: true,
    missingField: null,
  }));
}

export function ReceiptTab({ transport, data }: CaseTabProps) {
  const path = `/v1/receipts?case=${encodeURIComponent(data.case.id)}`;
  const calls = useLoad(() => apiGet<ReceiptCall[]>(transport, path, Array.isArray), path);
  return (
    <div className="lo-case-tab">
      <AgentProgress
        steps={calls.state === 'ready' ? stepsFromCalls(calls.data) : []}
        loading={calls.state === 'loading'}
        error={calls.state === 'error'}
        onReload={calls.reload}
      />
      <h2>Receipt</h2>
      <Receipt transport={transport} caseId={data.case.id} />
    </div>
  );
}
