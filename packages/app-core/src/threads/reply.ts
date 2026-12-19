import type { Case, Message, Thread, ThreadIntent, Workspace } from '@lifeos/contracts';
import { choiceIntents, maskSlots, resolveIntentByRules } from '@lifeos/core';
import type { ThreadStore } from '@lifeos/store';
import type { RequestContext, ThreadDeps } from './deps.js';
import { choiceOptions, HANDLERS, type HandlerContext } from './intents.js';
import { readWithModel } from './read-message.js';
import { finish, ReplyWriter } from './writer.js';

// The reply pipeline for one owner message (CHAT-UI 3.3): resolve the intent in code (with the
// "Read a message" call only when code cannot tell and the route allows it), run its handler,
// and finish the reply. Code owns every number; the reply holds only keys and id refs.

export interface ReplyInput {
  text: string;
  sourceIds: string[];
  // Set by a choice click or a retry: the intent is known, nothing is read again.
  forced: { intent: ThreadIntent | 'open_library' } | null;
}

export interface ReplyRun {
  deps: ThreadDeps;
  store: ThreadStore;
  context: RequestContext;
  thread: Thread;
  reply: Pick<Message, 'id' | 'threadId'>;
  input: ReplyInput;
  isStopped: () => boolean;
  replacePartId?: string;
}

async function caseOf(deps: ThreadDeps, thread: Thread): Promise<Case | null> {
  return thread.caseId !== null ? deps.caseById(thread.vaultId, thread.caseId) : null;
}

/** Run the reply. Never throws: an unexpected failure becomes an error part and status failed. */
export async function runReply(run: ReplyRun): Promise<ReplyWriter> {
  const { deps, store, thread } = run;
  const writer = new ReplyWriter(deps, store, thread.vaultId, thread.id, run.reply.id, run.isStopped, run.replacePartId ?? null);
  try {
    const workspace = await deps.workspace(thread.vaultId, thread.workspaceId);
    if (workspace === null) throw new Error('thread workspace missing');
    const theCase = await caseOf(deps, thread);
    const h: HandlerContext = {
      deps,
      store,
      context: { ...run.context, workspaceId: thread.workspaceId },
      thread,
      workspace,
      theCase,
      text: run.input.text,
      sourceIds: run.input.sourceIds,
      writer,
      requestBase: `thread:${run.reply.id}`,
      modelLine: null,
    };
    await dispatch(h, run, workspace);
    if (!writer.stopped()) await finish(deps, store, thread.vaultId, run.reply, 'complete');
  } catch {
    try {
      await writer.fail('INTERNAL', { intent: run.input.forced?.intent ?? 'help', refs: {}, text: run.input.text, sourceIds: run.input.sourceIds });
    } finally {
      await finish(deps, store, thread.vaultId, run.reply, 'failed');
    }
  }
  return writer;
}

async function dispatch(h: HandlerContext, run: ReplyRun, workspace: Workspace): Promise<void> {
  const forced = run.input.forced;
  if (forced !== null) {
    if (forced.intent === 'open_library') {
      await h.writer.line('library_hint');
      return;
    }
    await HANDLERS[forced.intent](h);
    return;
  }
  const masked = maskSlots(h.text);
  const rules = resolveIntentByRules({
    text: h.text,
    slots: masked.slots.map((s) => ({ kind: s.kind, value: s.value, start: 0, end: 0 })),
    hasAttachments: h.sourceIds.length > 0,
    threadHasCase: h.theCase !== null,
  });
  if (rules.approvalWords) {
    // Typed text approves nothing: say so, then show what is waiting for the card buttons.
    await h.writer.line('typed_text_approves_nothing');
    await HANDLERS.show_approvals(h);
    return;
  }
  if (rules.intent !== null) {
    await HANDLERS[rules.intent](h);
    return;
  }
  if (h.text.trim().length > 0) {
    const read = await readWithModel(h.deps, h.writer, {
      workspace,
      previewAccepted: await h.store.previewAccepted(h.thread.vaultId, h.thread.id),
      masked,
      ownerText: h.text,
      recordTitles: [h.thread.title, h.theCase?.objective ?? '', workspace.name].filter((t) => t.length > 0),
      caseId: h.theCase?.id ?? null,
    });
    if (h.writer.stopped()) return;
    if (read !== null) {
      h.modelLine = read.replyText;
      await HANDLERS[read.intent](h);
      return;
    }
  }
  await h.writer.line('choose_one');
  await h.writer.add({ kind: 'choices', options: choiceOptions(choiceIntents(rules.ranked, h.theCase !== null), h.theCase) });
}
