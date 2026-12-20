import type { Action, Case, ChoiceIntent, ErrorCode, OutboundCall, Thread, ThreadIntent, Workspace } from '@lifeos/contracts';
import { caseFigures, caseObjectiveFrom, caseTitle, caseTemplateFor, choiceIntents, resolveIntentByRules, type CopyTableKey } from '@lifeos/core';
import type { ThreadStore } from '@lifeos/store';
import { errorCodeOf, type RequestContext, type ThreadDeps } from './deps.js';
import type { RetryData, ReplyWriter } from './writer.js';

// One handler per intent (CHAT-UI 3.3 step 6). A handler only calls existing core routes and
// appends parts: a code line first, then steps, then cards that reference real records by id,
// then at most one generated board. No handler writes a figure into a part, and none approves,
// sends, buys or books anything: payments and outside lookups end at a consent card, approvals
// at the sealed card, decisions at the sealed Decide card.

export interface HandlerContext {
  deps: ThreadDeps;
  store: ThreadStore;
  context: RequestContext;
  thread: Thread;
  workspace: Workspace;
  theCase: Case | null;
  text: string;
  sourceIds: string[];
  writer: ReplyWriter;
  // Stable prefix for the request ids of this reply's own writes, so a retry replays them.
  requestBase: string;
  // A model line that passed the checks, shown instead of the handler's first code line.
  modelLine: string | null;
}

type Handler = (h: HandlerContext) => Promise<void>;

const MAX_ITEM_CARDS = 3;

function retryData(h: HandlerContext, intent: string): RetryData {
  return { intent, refs: {}, text: h.text, sourceIds: h.sourceIds };
}

/** The opening line: the model's line when it passed the checks, else the code line. */
async function opening(h: HandlerContext, key: CopyTableKey, refs: Record<string, string> = {}): Promise<void> {
  if (h.modelLine !== null) {
    await h.writer.add({ kind: 'line', origin: 'model', text: h.modelLine, fallbackKey: key });
    h.modelLine = null;
    return;
  }
  await h.writer.line(key, refs);
}

async function failWith(h: HandlerContext, intent: string, code: string): Promise<void> {
  await h.writer.fail(code as ErrorCode, retryData(h, intent));
}

function sub(h: HandlerContext, stage: string): RequestContext {
  return { ...h.context, requestId: `${h.requestBase}:${stage}` };
}

async function needsCase(h: HandlerContext): Promise<boolean> {
  if (h.theCase !== null) return false;
  await opening(h, 'needs_case');
  await h.writer.add({
    kind: 'choices',
    options: [
      { intent: 'open_case', refs: {}, label: 'intent_open_case' },
      { intent: 'open_library', refs: {}, label: 'intent_open_library' },
    ],
  });
  return true;
}

/** A generated board through the existing screen pipeline, or the Standard view with its reason. */
async function board(h: HandlerContext, theCase: Case): Promise<void> {
  const step = await h.writer.add({ kind: 'step', label: 'preparing_view', state: 'running' });
  if (step === null || step.kind !== 'step') return;
  const started = Date.now();
  const res = await h.deps.call(sub(h, 'screen'), 'POST', `/v1/cases/${theCase.id}/screen`, { group: 'core' });
  const ms = Math.max(0, Date.now() - started);
  let program: string | undefined;
  let fallback: 'generator_unavailable' | 'not_set_up' | 'endpoint_unreachable' | 'invalid_twice' | 'route_none' | undefined;
  if (res.success) {
    const data = res.data as { fallback?: boolean; program?: unknown; reason?: unknown };
    if (data.fallback === false && typeof data.program === 'string' && data.program.length > 0) program = data.program;
    else {
      const reason = data.reason;
      fallback =
        reason === 'not_set_up' || reason === 'endpoint_unreachable' || reason === 'invalid_twice' || reason === 'route_none'
          ? reason
          : 'generator_unavailable';
    }
  } else {
    const code = errorCodeOf(res);
    fallback = code === 'NOT_SET_UP' ? 'not_set_up' : code === 'MODEL_ROUTE_NONE' ? 'route_none' : 'generator_unavailable';
  }
  await h.writer.update({ ...step, state: 'done', ms });
  await h.writer.add({ kind: 'openui', caseId: theCase.id, group: 'core', ...(program !== undefined ? { program } : { fallback }) });
}

async function linkObject(h: HandlerContext, objectType: 'case' | 'watch' | 'action' | 'decision' | 'source' | 'draft', objectId: string): Promise<void> {
  await h.store.addLink(
    { threadId: h.thread.id, messageId: h.writer.messageId, objectType, objectId, createdAt: h.deps.nowIso() },
    h.thread.vaultId,
  );
}

const openCase: Handler = async (h) => {
  if (h.theCase !== null) {
    // One case per thread: point at the case this thread already holds.
    await opening(h, 'case_already_here', { case: h.theCase.id });
    await h.writer.add({ kind: 'card', template: 'summary', cardType: 'case_summary', ref: { kind: 'case', id: h.theCase.id }, revisionAtPost: h.theCase.revision });
    return;
  }
  const settings = await h.deps.call(h.context, 'GET', '/v1/settings');
  const currency = settings.success ? (settings.data as Record<string, unknown>)['APP_CURRENCY'] : undefined;
  if (typeof currency !== 'string') {
    await h.writer.line('case_currency_missing');
    // The market and currency form, inline: once saved, Try again opens the case.
    await h.writer.add({ kind: 'card', template: 'form', cardType: 'preferences_form', ref: { kind: 'workspace', id: h.workspace.id } });
    await failWith(h, 'open_case', 'NOT_SET_UP');
    return;
  }
  const objective = h.sourceIds.length > 0 ? await objectiveFor(h) : caseObjectiveFrom(h.text).slice(0, 500);
  const template = caseTemplateFor(objective, h.workspace.template);
  const created = await h.deps.call(
    { ...sub(h, 'case'), workspaceId: h.workspace.id },
    'POST',
    '/v1/cases',
    { template, objective, currency },
  );
  if (!created.success) {
    await h.writer.line('case_not_opened');
    await failWith(h, 'open_case', errorCodeOf(created));
    return;
  }
  const caseId = (created.data as { caseId: string }).caseId;
  const theCase = await h.deps.caseById(h.thread.vaultId, caseId);
  if (theCase === null) {
    await failWith(h, 'open_case', 'INTERNAL');
    return;
  }
  const bound = await h.store.touchThread(h.thread.vaultId, h.thread.id, (t) => ({
    ...t,
    caseId: theCase.id,
    ...(t.titleSource === 'code' ? { title: caseTitle(theCase.objective) } : {}),
    updatedAt: h.deps.nowIso(),
  }));
  if (bound !== null) h.thread = bound;
  h.theCase = theCase;
  await linkObject(h, 'case', theCase.id);
  await opening(h, 'case_opened', { case: theCase.id });
  await h.writer.add({ kind: 'card', template: 'summary', cardType: 'case_summary', ref: { kind: 'case', id: theCase.id }, revisionAtPost: theCase.revision });
  await board(h, theCase);
  await figureForms(h, theCase);
};

/**
 * Figures the owner gave in the message that opened the case ("repair quote 4500, new one 32000,
 * budget 40000")
 * come back as form cards filled in from that message. Nothing is stored until the owner saves.
 */
async function figureForms(h: HandlerContext, theCase: Case): Promise<void> {
  const figures = caseFigures(h.text);
  if (figures.repair === null && figures.replace === null && figures.budget === null) return;
  await h.writer.line('figures_to_confirm');
  if (figures.repair !== null) {
    await h.writer.add({ kind: 'card', template: 'form', cardType: 'quote_form', ref: { kind: 'case', id: theCase.id }, revisionAtPost: theCase.revision });
  }
  if (figures.replace !== null) {
    await h.writer.add({ kind: 'card', template: 'form', cardType: 'offer_form', ref: { kind: 'case', id: theCase.id }, revisionAtPost: theCase.revision });
  }
  if (figures.budget !== null) {
    await h.writer.add({ kind: 'card', template: 'form', cardType: 'envelope_form', ref: { kind: 'case', id: theCase.id }, revisionAtPost: theCase.revision });
  }
}

const openCaseFromAttachment: Handler = async (h) => {
  const readings = [];
  for (const sourceId of h.sourceIds) {
    const step = await h.writer.add({ kind: 'step', label: 'reading_document', state: 'running' });
    if (step === null || step.kind !== 'step') return;
    const doc = await h.deps.documentForSource(h.thread.vaultId, sourceId);
    await h.writer.update({ ...step, state: doc !== null ? 'done' : 'failed' });
    if (doc === null) continue;
    readings.push(doc);
    await linkObject(h, 'source', sourceId);
  }
  if (readings.length === 0) {
    await opening(h, 'document_missing');
    await h.writer.fail('NOT_FOUND', null);
    return;
  }
  await opening(h, h.theCase !== null ? 'document_added' : 'document_read', h.theCase !== null ? { case: h.theCase.id } : {});
  for (const doc of readings.slice(0, MAX_ITEM_CARDS)) {
    await h.writer.add({ kind: 'card', template: 'form', cardType: 'capture', ref: { kind: 'document_reading', id: doc.id } });
  }
  if (h.theCase !== null) return;
  // No case yet (D-document-without-case): a question about the file is answered from its
  // reading, as the voice question does, and one click opens a case from the file.
  if (isDocumentQuestion(h.text)) await answerFromDocuments(h);
  await h.writer.add({ kind: 'choices', options: [{ intent: 'open_case', refs: {}, label: 'intent_open_case_from_attachment' }] });
};

/** Next to an attached file, a question ("When did I buy this?") is about that file. */
function isDocumentQuestion(text: string): boolean {
  if (/\b(when|what|which|who|how much)\b[^.!]*\?\s*$/i.test(text)) return true;
  return resolveIntentByRules({ text, slots: [], hasAttachments: false, threadHasCase: false }).ranked.includes('question_about_document');
}

/** The case objective for a case opened from a file: the owner's words, unless they only ask about the file. */
async function objectiveFor(h: HandlerContext): Promise<string> {
  const words = h.text.trim();
  if (words.length > 0 && !isDocumentQuestion(words)) return words.slice(0, 500);
  for (const sourceId of h.sourceIds) {
    const fields = (await h.deps.documentForSource(h.thread.vaultId, sourceId))?.reading.fields;
    const named = [fields?.brand?.text, fields?.modelNumber?.text].filter((t): t is string => t !== undefined && t.trim().length > 0).join(' ');
    if (named.length > 0) return named.slice(0, 500);
  }
  return words.length > 0 ? words.slice(0, 500) : 'Case from an invoice';
}

function formHandler(key: CopyTableKey, cardType: CopyTableKey): Handler {
  return async (h) => {
    if (await needsCase(h)) return;
    const theCase = h.theCase as Case;
    await opening(h, key, { case: theCase.id });
    await h.writer.add({ kind: 'card', template: 'form', cardType, ref: { kind: 'case', id: theCase.id }, revisionAtPost: theCase.revision });
  };
}

function consentHandler(key: CopyTableKey, cardType: CopyTableKey): Handler {
  // An outside lookup always stops at the consent card; typing never runs it.
  return async (h) => {
    if (await needsCase(h)) return;
    const theCase = h.theCase as Case;
    await opening(h, key, { case: theCase.id });
    await h.writer.add({ kind: 'card', template: 'status', cardType, ref: { kind: 'case', id: theCase.id }, revisionAtPost: theCase.revision });
  };
}

function boardHandler(key: CopyTableKey): Handler {
  return async (h) => {
    if (await needsCase(h)) return;
    const theCase = h.theCase as Case;
    await opening(h, key, { case: theCase.id });
    await board(h, theCase);
  };
}

const decide: Handler = async (h) => {
  if (await needsCase(h)) return;
  const theCase = h.theCase as Case;
  await opening(h, 'decide_shown', { case: theCase.id });
  await h.writer.add({ kind: 'card', template: 'sealed', cardType: 'decide', ref: { kind: 'case', id: theCase.id }, revisionAtPost: theCase.revision });
};

const recordOutcome: Handler = async (h) => {
  if (await needsCase(h)) return;
  const theCase = h.theCase as Case;
  const res = await h.deps.call(h.context, 'GET', `/v1/cases/${theCase.id}`);
  const decision = res.success ? (res.data as { decision?: { id: string; revision: number } | null }).decision : null;
  if (decision === null || decision === undefined) {
    await opening(h, 'no_decision_yet', { case: theCase.id });
    await h.writer.add({ kind: 'choices', options: [{ intent: 'decide', refs: { case: theCase.id }, label: 'intent_decide' }] });
    return;
  }
  await linkObject(h, 'decision', decision.id);
  await opening(h, 'outcome_entry', { case: theCase.id });
  await h.writer.add({ kind: 'card', template: 'form', cardType: 'outcome_form', ref: { kind: 'decision', id: decision.id }, revisionAtPost: decision.revision });
};

const showReceipt: Handler = async (h) => {
  const query: Record<string, string> = h.theCase !== null ? { case: h.theCase.id } : {};
  const res = await h.deps.call(h.context, 'GET', '/v1/receipts', undefined, query);
  if (!res.success) {
    await failWith(h, 'show_receipt', errorCodeOf(res));
    return;
  }
  const calls = (res.data as OutboundCall[]).slice().sort((a, b) => b.at.localeCompare(a.at));
  const latest = calls[0];
  if (latest === undefined) {
    await opening(h, 'no_outside_calls');
    return;
  }
  await opening(h, 'receipt_shown', h.theCase !== null ? { case: h.theCase.id } : {});
  await h.writer.add({ kind: 'card', template: 'summary', cardType: 'receipt', ref: { kind: 'outbound_call', id: latest.id } });
};

const showToday: Handler = async (h) => {
  const res = await h.deps.call(h.context, 'GET', '/v1/cases');
  if (!res.success) {
    await failWith(h, 'show_today', errorCodeOf(res));
    return;
  }
  const open = (res.data as { cases: Case[] }).cases
    .filter((c) => c.state === 'open')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, MAX_ITEM_CARDS);
  if (open.length === 0) {
    await opening(h, 'no_open_decisions');
    return;
  }
  await opening(h, 'today_shown');
  for (const c of open) {
    await h.writer.add({ kind: 'card', template: 'summary', cardType: 'today_decision', ref: { kind: 'case', id: c.id }, revisionAtPost: c.revision });
  }
};

const showApprovals: Handler = async (h) => {
  const res = await h.deps.call(h.context, 'GET', '/v1/actions');
  if (!res.success) {
    await failWith(h, 'show_approvals', errorCodeOf(res));
    return;
  }
  const inbox = (res.data as { inbox: Action[] }).inbox.slice(0, MAX_ITEM_CARDS);
  if (inbox.length === 0) {
    await opening(h, 'no_approvals');
    return;
  }
  await opening(h, 'approvals_shown');
  for (const action of inbox) {
    await linkObject(h, 'action', action.id);
    await h.writer.add({ kind: 'card', template: 'sealed', cardType: 'approval', ref: { kind: 'action', id: action.id }, revisionAtPost: action.revision });
  }
};

const draftMessage: Handler = async (h) => {
  await opening(h, 'draft_start');
  const ref = h.theCase !== null ? { kind: 'case' as const, id: h.theCase.id } : { kind: 'workspace' as const, id: h.workspace.id };
  await h.writer.add({ kind: 'card', template: 'form', cardType: 'draft_form', ref });
};

/** The voice-question path: the answer card cites the stored reading it came from. */
async function answerFromDocuments(h: HandlerContext): Promise<void> {
  const res = await h.deps.call(sub(h, 'question'), 'POST', '/v1/voice/questions', { transcript: h.text.slice(0, 500) });
  const documentId = res.success ? (res.data as { documentId?: unknown }).documentId : undefined;
  if (typeof documentId !== 'string') {
    await opening(h, 'document_no_answer');
    return;
  }
  await opening(h, 'document_answer_shown');
  await h.writer.add({ kind: 'card', template: 'summary', cardType: 'document_answer', ref: { kind: 'document_reading', id: documentId } });
}

const questionAboutDocument: Handler = answerFromDocuments;

const help: Handler = async (h) => {
  await opening(h, 'help');
  const intents = choiceIntents([], h.theCase !== null).filter((i) => i !== 'help');
  await h.writer.add({ kind: 'choices', options: choiceOptions(intents, h.theCase) });
};

export function choiceOptions(intents: readonly ThreadIntent[], theCase: Case | null): { intent: ChoiceIntent; refs: Record<string, string>; label: string }[] {
  const refs = theCase !== null ? { case: theCase.id } : {};
  return [
    ...intents.slice(0, 4).map((intent) => ({ intent, refs, label: `intent_${intent}` })),
    { intent: 'open_library' as const, refs: {}, label: 'intent_open_library' },
  ];
}

export const HANDLERS: Readonly<Record<ThreadIntent, Handler>> = {
  open_case_from_attachment: openCaseFromAttachment,
  open_case: openCase,
  add_quote: formHandler('quote_entry', 'quote_form'),
  set_envelope: formHandler('envelope_entry', 'envelope_form'),
  add_trip_component: formHandler('trip_entry', 'trip_component_form'),
  lookup_prices: consentHandler('lookup_needs_consent', 'lookup_consent'),
  lookup_repair_shops: consentHandler('repair_shops_need_consent', 'repair_shops_consent'),
  show_compare: boardHandler('compare_shown'),
  show_plan_impact: boardHandler('plan_impact_shown'),
  show_opinions: boardHandler('opinions_shown'),
  decide,
  record_outcome: recordOutcome,
  watch: consentHandler('watch_needs_consent', 'watch_consent'),
  show_receipt: showReceipt,
  show_today: showToday,
  show_approvals: showApprovals,
  draft_message: draftMessage,
  question_about_document: questionAboutDocument,
  help,
};
