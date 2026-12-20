import {
  OutboundCallSchema,
  ReadMessageOutputSchema,
  ThreadIntentSchema,
  type ThreadIntent,
  type Workspace,
} from '@lifeos/contracts';
import { checkModelLine, type MaskedText } from '@lifeos/core';
import type { ThreadDeps } from './deps.js';
import type { ReplyWriter } from './writer.js';

// The "Read a message" model call (D-read-message). Runs only when code rules could not tell
// the intent, only on a `local` route or on `text_with_preview` after the owner saw the preview,
// and only on text the slot masker already emptied of values. The output must parse as
// ReadMessageOutputSchema and name only tokens that exist; anything else is dropped and the
// caller shows choices. A receipt row records every call that reached an endpoint.

export interface ReadOutcome {
  intent: ThreadIntent;
  // A model line that passed every check, or null (the code line is used instead).
  replyText: string | null;
}

export interface ReadInput {
  workspace: Workspace;
  previewAccepted: boolean;
  masked: MaskedText;
  ownerText: string;
  recordTitles: string[];
  caseId: string | null;
}

export function readerAllowed(deps: ThreadDeps, input: Pick<ReadInput, 'workspace' | 'previewAccepted'>): boolean {
  if (deps.messageReader === undefined) return false;
  if (input.workspace.modelRoute === 'local') return true;
  return input.workspace.modelRoute === 'text_with_preview' && input.previewAccepted;
}

export async function readWithModel(deps: ThreadDeps, writer: ReplyWriter, input: ReadInput): Promise<ReadOutcome | null> {
  const reader = deps.messageReader;
  if (reader === undefined || !readerAllowed(deps, input)) return null;
  const step = await writer.add({ kind: 'step', label: 'reading_message', state: 'running' });
  if (step === null || step.kind !== 'step') return null;
  const started = Date.now();
  const result = await reader.read({
    maskedText: input.masked.masked,
    slots: input.masked.slots.map(({ token, kind }) => ({ token, kind })),
    intents: ThreadIntentSchema.options,
    route: input.workspace.modelRoute,
  });
  let callId: string | undefined;
  if (result.status === 'ok' || result.status === 'failed') {
    const call = OutboundCallSchema.parse({
      id: deps.newId('call'),
      caseId: input.caseId,
      destination: 'model',
      provider: input.workspace.modelRoute === 'local' ? 'local_model' : 'hosted_model',
      endpoint: result.endpoint,
      ...(result.model !== undefined && result.model !== '' ? { model: result.model } : {}),
      fieldsSent: ['masked_text'],
      notSent: ['amounts', 'dates', 'model numbers', 'links', 'emails', 'account numbers', 'secrets', 'attachments'],
      at: deps.nowIso(),
      latencyMs: Math.max(0, Math.round(result.latencyMs)),
      billedCostUsd: null,
      runId: deps.newId('run'),
      purpose: 'read_message',
      status: result.status,
      vaultId: input.workspace.vaultId,
    });
    await deps.writeReceipt(call);
    callId = call.id;
  }
  const ms = Math.max(0, Date.now() - started);
  const outcome = result.status === 'ok' ? validate(result.output, input) : null;
  const state = result.status === 'not_set_up' ? 'not_set_up' : outcome !== null ? 'done' : 'failed';
  await writer.update({ ...step, state, ms, ...(callId !== undefined ? { callId } : {}) });
  return outcome;
}

function validate(output: unknown, input: ReadInput): ReadOutcome | null {
  const parsed = ReadMessageOutputSchema.safeParse(output);
  if (!parsed.success) return null;
  const known = new Set(input.masked.slots.map((s) => s.token));
  if (Object.values(parsed.data.slotRefs).some((token) => !known.has(token))) return null;
  let replyText: string | null = null;
  if (parsed.data.replyText !== undefined) {
    const verdict = checkModelLine(parsed.data.replyText, {
      maskedValues: input.masked.slots.map((s) => s.value),
      ownerText: input.ownerText,
      recordTitles: input.recordTitles,
    });
    replyText = verdict.ok ? verdict.text : null;
  }
  return { intent: parsed.data.intent, replyText };
}
