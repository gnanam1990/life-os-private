import type { Transport } from '../../transport.js';

export type HandoffChannel = 'copy' | 'mailto' | 'eml';

export interface DraftHandoffInput {
  caseId: string;
  approverId: string;
  channel: HandoffChannel;
  recipient: string;
  subject: string;
  draftText: string;
}

export type DraftHandoffResult =
  | { ok: true; handoffState: 'handed_off'; caseStateBefore: string; caseStateAfter: string }
  | { ok: false; error: string };

export type PerformOwnerHandoff = () => Promise<{ ok: true } | { ok: false; error: string }>;

const CASE_ID_PATTERN = /^case_[0-9A-HJKMNP-TV-Z]{26}$/;
const PROFILE_ID_PATTERN = /^prof_[0-9A-HJKMNP-TV-Z]{26}$/;
const HANDOFF_TTL_SECONDS = 900;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function envelopeData(value: unknown): unknown {
  if (!isRecord(value) || value['success'] !== true) return undefined;
  return value['data'];
}

async function readCaseState(
  transport: Transport,
  caseId: string,
): Promise<{ ok: true; state: string } | { ok: false; error: string }> {
  const res = await transport.get(`/v1/cases/${caseId}`);
  if (!res.ok) return { ok: false, error: res.error };
  const data = envelopeData(res.value);
  if (!isRecord(data) || !isRecord(data['case']) || typeof data['case']['state'] !== 'string') {
    return { ok: false, error: 'case response did not include a state' };
  }
  return { ok: true, state: data['case']['state'] };
}

function preparedAction(value: unknown): { id: string; revision: number } | null {
  const data = envelopeData(value);
  if (!isRecord(data) || !isRecord(data['action'])) return null;
  const action = data['action'];
  if (typeof action['id'] !== 'string' || typeof action['revision'] !== 'number') return null;
  return { id: action['id'], revision: action['revision'] };
}

function authorization(value: unknown): string | null {
  const data = envelopeData(value);
  if (!isRecord(data) || typeof data['authorizationId'] !== 'string') return null;
  return data['authorizationId'];
}

function handedOff(value: unknown): boolean {
  const data = envelopeData(value);
  return isRecord(data) && isRecord(data['handoff']) && data['handoff']['state'] === 'handed_off';
}

function prepareBody(input: DraftHandoffInput): Record<string, unknown> {
  return {
    caseId: input.caseId,
    level: 'external_commitment',
    kind: 'message_handoff',
    target: input.recipient,
    details: {
      channel: input.channel,
      recipient: input.recipient,
      subject: input.subject,
      draftText: input.draftText,
      externalEffect: 'owner_app_handoff_only',
    },
    ttlSeconds: HANDOFF_TTL_SECONDS,
  };
}

export async function recordDraftHandoff(
  transport: Transport,
  input: DraftHandoffInput,
  performOwnerHandoff?: PerformOwnerHandoff,
): Promise<DraftHandoffResult> {
  if (!CASE_ID_PATTERN.test(input.caseId)) return { ok: false, error: 'invalid case id' };
  if (!PROFILE_ID_PATTERN.test(input.approverId)) return { ok: false, error: 'invalid approver id' };
  if (input.recipient.trim() === '') return { ok: false, error: 'recipient is required' };
  if (input.subject.trim() === '') return { ok: false, error: 'subject is required' };
  if (input.draftText.trim() === '') return { ok: false, error: 'draft text is required' };

  const before = await readCaseState(transport, input.caseId);
  if (!before.ok) return { ok: false, error: before.error };
  if (before.state !== 'waiting') return { ok: false, error: 'case is not waiting' };

  const prepared = await transport.post('/v1/actions/prepare', prepareBody(input));
  if (!prepared.ok) return { ok: false, error: prepared.error };
  const action = preparedAction(prepared.value);
  if (action === null) return { ok: false, error: 'prepare response did not include the action' };

  const approved = await transport.post(`/v1/actions/${action.id}/approve`, {
    approverId: input.approverId,
    expectedRevision: action.revision,
  });
  if (!approved.ok) return { ok: false, error: approved.error };
  const authorizationId = authorization(approved.value);
  if (authorizationId === null)
    return { ok: false, error: 'approval response did not include an authorization' };

  if (performOwnerHandoff !== undefined) {
    const performed = await performOwnerHandoff();
    if (!performed.ok) return { ok: false, error: performed.error };
  }

  const handed = await transport.post(`/v1/actions/${action.id}/handoff`, {
    channel: input.channel,
    authorizationId,
  });
  if (!handed.ok) return { ok: false, error: handed.error };
  if (!handedOff(handed.value)) return { ok: false, error: 'hand-off was not recorded as handed off' };

  const after = await readCaseState(transport, input.caseId);
  if (!after.ok) return { ok: false, error: after.error };
  if (after.state !== before.state) return { ok: false, error: 'case state changed during hand-off' };
  return { ok: true, handoffState: 'handed_off', caseStateBefore: before.state, caseStateAfter: after.state };
}
