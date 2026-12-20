import { AgentProgress, type AgentProgressStep } from '../../features/progress/agent-progress.js';
import { apiGet } from '../../api.js';
import { useLoad } from '../../use-load.js';
import { deviceTimeZone, exactTime } from '../../chat/format.js';
import { Receipt, type ReceiptCall } from '../receipt.js';
import type { CaseTabProps } from './case-data.js';

const DONE = new Set(['ok', 'success', 'done', 'succeeded']);

const STEP_NAMES: Readonly<Record<string, string>> = {
  screen: 'Board layout',
  draft: 'Draft written',
  read_message: 'Message read',
};

/** What the call did, in words: its purpose, else where it went. Never the endpoint URL. */
function stepName(c: ReceiptCall): string {
  const purpose = c.purpose ?? '';
  if (STEP_NAMES[purpose] !== undefined) return STEP_NAMES[purpose];
  if (purpose.startsWith('watch:')) return 'Price watch check';
  if (c.destination === 'monid') return 'Price lookup';
  if (c.destination === 'map_tiles') return 'Map tiles';
  return 'Model call';
}

/** Each recorded outside call is one step of the work done for this case, at local time. */
export function stepsFromCalls(calls: readonly ReceiptCall[], timeZone = deviceTimeZone()): AgentProgressStep[] {
  return calls.map((c) => ({
    id: c.id,
    step: stepName(c),
    owner: c.provider,
    model: c.model ?? null,
    source: c.destination,
    checkedAt: exactTime(c.at, timeZone) || c.at,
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
