import { z } from 'zod';
import { ActionSchema } from './schemas/action.js';
import { AuditEntrySchema } from './schemas/audit-entry.js';
import { CaseSchema } from './schemas/case.js';
import { ErrorSchema } from './schemas/error.js';
import { LabeledMoneySchema } from './schemas/labeled-money.js';
import { OpinionSchema } from './schemas/opinion.js';
import { DecisionSchema } from './schemas/decision.js';
import { EpisodeSchema } from './schemas/episode.js';
import { EvidenceSchema } from './schemas/evidence.js';
import { GrantSchema } from './schemas/grant.js';
import { LedgerEntrySchema } from './schemas/ledger-entry.js';
import { MonitorSchema } from './schemas/monitor.js';
import { ObservationSchema } from './schemas/observation.js';
import { OfferSchema } from './schemas/offer.js';
import { OutboundCallSchema } from './schemas/outbound-call.js';
import { RepairShopSchema } from './schemas/repair-shop.js';
import { ScenarioSchema } from './schemas/scenario.js';
import { SettingsSchema } from './schemas/settings.js';
import { WatchSchema } from './schemas/watch.js';
import { WorkspaceSchema } from './schemas/workspace.js';
import {
  MAX_ATTACHMENTS,
  MAX_CHOICES,
  MessageIdSchema,
  MessagePartSchema,
  MessageSchema,
  OWNER_TEXT_MAX_LENGTH,
  ThreadIdSchema,
} from './schemas/message.js';
import { THREAD_TITLE_MAX_LENGTH, ThreadSchema } from './schemas/thread.js';
import { ThreadStreamFrameSchema } from './schemas/thread-event.js';
import { ThreadLinkSchema } from './schemas/thread-link.js';

export const ErrorCode = z.enum([
  'VALIDATION_FAILED',
  'CONFLICT_STALE_REVISION',
  'NOT_FOUND',
  'SCOPE_DENIED',
  'NOT_SET_UP',
  'SOURCE_UNAVAILABLE',
  'RATE_LIMITED',
  'COST_CAP_EXCEEDED',
  'CURRENCY_MISMATCH',
  'MODEL_ROUTE_NONE',
  'LOCKED',
  'APPROVAL_INVALID',
  'INTERNAL',
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

const caseId = z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/);
const requestId = z.string().min(1);
const ulidish = z.string().min(1);

export interface RouteSpec {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT';
  path: string;
  request: z.ZodTypeAny;
  response: z.ZodTypeAny;
}

// A typed route answers with the shared envelope: the payload on success, or an error.
const objectResponse = (schema: z.ZodTypeAny) =>
  z.union([
    z.strictObject({ success: z.literal(true), data: schema, error: z.null(), meta: z.record(z.string(), z.unknown()) }),
    z.strictObject({ success: z.literal(false), data: z.null(), error: ErrorSchema, meta: z.record(z.string(), z.unknown()) }),
  ]);

const listOf = (schema: z.ZodTypeAny) => objectResponse(z.array(schema));

const workspaceId = z.string().regex(/^ws_[0-9A-HJKMNP-TV-Z]{26}$/);
export const THREAD_PAGE_SIZE = 50;

// Rename, pin, archive or unarchive, or move workspace (refused once a case binds).
const threadPatch = z
  .strictObject({
    title: z.string().min(1).max(THREAD_TITLE_MAX_LENGTH).optional(),
    pinned: z.boolean().optional(),
    archived: z.boolean().optional(),
    workspaceId: workspaceId.optional(),
  })
  .refine((b) => Object.keys(b).length > 0, { message: 'a thread patch changes at least one field' });

// An owner message: text, attachments already imported through POST /v1/imports, or both.
const postMessage = z
  .strictObject({
    text: z.string().min(1).max(OWNER_TEXT_MAX_LENGTH).optional(),
    sourceIds: z.array(z.string().regex(/^src_[0-9A-HJKMNP-TV-Z]{26}$/)).min(1).max(MAX_ATTACHMENTS).optional(),
    // Set when the composer showed "This text goes to {endpoint}" and the owner chose Send
    // (D-read-message, D-thread-preview). Only then may a text_with_preview workspace send the
    // masked text to the "Read a message" call; the thread remembers it from then on.
    previewShown: z.literal(true).optional(),
  })
  .refine((b) => b.text !== undefined || b.sourceIds !== undefined, { message: 'a message carries text or attachments' });

export const ROUTES: readonly RouteSpec[] = [
  // First case (02-TDD.md 6.1)
  { method: 'POST', path: '/v1/imports', request: z.strictObject({ mime: z.string().min(1), csvText: z.string().optional(), mapping: z.strictObject({ date: z.string(), description: z.string(), amount: z.string(), currency: z.string().optional() }).optional(), separator: z.enum(['.', ',']).optional(), contentBase64: z.string().optional(), caseId: z.string().optional() }), response: z.unknown() },
  { method: 'POST', path: '/v1/cases', request: z.unknown(), response: objectResponse(z.strictObject({ caseId, revision: z.number().int().min(1), missing: z.array(z.string()) })) },
  { method: 'GET', path: '/v1/cases', request: z.undefined(), response: objectResponse(z.strictObject({ cases: z.array(CaseSchema), countsByState: z.partialRecord(z.enum(['open', 'waiting', 'watching', 'done']), z.number().int().min(0)) })) },
  { method: 'GET', path: '/v1/cases/{id}', request: z.undefined(), response: objectResponse(z.strictObject({ case: CaseSchema, offers: z.array(OfferSchema), shops: z.array(RepairShopSchema), scenarios: z.array(ScenarioSchema), opinions: z.array(OpinionSchema), labels: z.array(LabeledMoneySchema) })) },
  { method: 'PATCH', path: '/v1/cases/{id}', request: z.unknown(), response: objectResponse(z.strictObject({ revision: z.number().int().min(1) })) },
  { method: 'PATCH', path: '/v1/cases/{id}/offers/{offerId}', request: z.strictObject({ excluded: z.boolean().optional(), variant: z.string().optional() }), response: objectResponse(z.strictObject({ revision: z.number().int().min(1) })) },
  { method: 'POST', path: '/v1/cases/{id}/opinions/{role}/feedback', request: z.strictObject({ notUseful: z.boolean() }), response: objectResponse(z.strictObject({ recorded: z.boolean() })) },
  { method: 'POST', path: '/v1/cases/{id}/lookups/price', request: z.strictObject({ requestId }), response: objectResponse(z.strictObject({ offers: z.array(OfferSchema), receiptIds: z.array(z.string()) })) },
  { method: 'POST', path: '/v1/cases/{id}/lookups/repair-shops', request: z.strictObject({ requestId }), response: objectResponse(z.strictObject({ shops: z.array(RepairShopSchema), receiptIds: z.array(z.string()) })) },
  { method: 'POST', path: '/v1/cases/{id}/lookups/trip', request: z.strictObject({ requestId }), response: z.unknown() },
  { method: 'POST', path: '/v1/cases/{id}/lookups/evidence', request: z.strictObject({ requestId }), response: objectResponse(z.strictObject({ evidence: z.array(EvidenceSchema), receiptIds: z.array(z.string()) })) },
  { method: 'POST', path: '/v1/cases/{id}/preview', request: z.strictObject({ scenarios: z.array(z.strictObject({ optionId: z.string(), removedComponentIds: z.array(z.string()) })) }), response: objectResponse(z.array(ScenarioSchema)) },
  { method: 'POST', path: '/v1/cases/{id}/screen', request: z.strictObject({ group: z.string() }), response: z.unknown() },
  { method: 'POST', path: '/v1/cases/{id}/decision', request: z.strictObject({ choice: z.string(), reason: z.string(), checkInDate: z.string(), isException: z.boolean() }), response: objectResponse(DecisionSchema) },
  { method: 'POST', path: '/v1/cases/{id}/outcome', request: z.strictObject({ outcome: z.string(), outcomeDate: z.string() }), response: objectResponse(DecisionSchema) },
  { method: 'GET', path: '/v1/cases/{id}/events', request: z.undefined(), response: z.unknown() },
  { method: 'POST', path: '/v1/watches', request: z.strictObject({ caseId, subject: z.strictObject({ modelNumber: z.string(), market: z.string(), condition: z.string() }), target: z.unknown(), everyHours: z.number().int().min(1), limits: z.strictObject({ callsPerDay: z.number().int().min(1), totalSpendUsd: z.number().min(0), endDate: z.string() }) }), response: objectResponse(WatchSchema) },
  { method: 'PATCH', path: '/v1/watches/{id}', request: z.strictObject({ target: z.unknown().optional(), state: z.enum(['active', 'paused', 'stopped']).optional() }), response: objectResponse(WatchSchema) },
  { method: 'POST', path: '/v1/watches/{id}/check', request: z.strictObject({ requestId }), response: objectResponse(ObservationSchema) },
  { method: 'GET', path: '/v1/receipts', request: z.undefined(), response: listOf(OutboundCallSchema) },
  { method: 'POST', path: '/v1/calendar/import', request: z.strictObject({ icsText: z.string() }), response: z.unknown() },
  { method: 'GET', path: '/v1/settings', request: z.undefined(), response: objectResponse(SettingsSchema) },
  { method: 'PATCH', path: '/v1/settings', request: SettingsSchema.partial(), response: objectResponse(SettingsSchema) },
  { method: 'GET', path: '/v1/connections', request: z.undefined(), response: objectResponse(z.strictObject({ MONID_API_KEY: z.boolean(), OPENAI_API_KEY: z.boolean(), LOCAL_MODEL_API_KEY: z.boolean() })) },
  // The service is the path parameter; the typed key is the body. It is never returned, logged or stored in a vault.
  { method: 'PUT', path: '/v1/connections/{service}', request: z.strictObject({ key: z.string().min(1) }), response: objectResponse(z.strictObject({ set: z.boolean() })) },
  { method: 'DELETE', path: '/v1/connections/{service}', request: z.undefined(), response: objectResponse(z.strictObject({ set: z.boolean() })) },
  // Whole product (02-TDD.md 6.2)
  { method: 'POST', path: '/v1/workspaces', request: z.unknown(), response: objectResponse(WorkspaceSchema) },
  { method: 'GET', path: '/v1/workspaces', request: z.undefined(), response: listOf(WorkspaceSchema) },
  { method: 'POST', path: '/v1/grants', request: z.strictObject({ fromWorkspaceId: ulidish, toWorkspaceId: ulidish, field: z.string(), purpose: z.string(), expiresAt: z.string() }), response: objectResponse(GrantSchema) },
  { method: 'DELETE', path: '/v1/grants/{id}', request: z.undefined(), response: objectResponse(z.strictObject({ invalidatedPlans: z.array(z.string()), invalidatedAlerts: z.array(z.string()) })) },
  { method: 'POST', path: '/v1/sources', request: z.strictObject({ kind: z.string(), contentBase64: z.string() }), response: z.unknown() },
  { method: 'GET', path: '/v1/ledger', request: z.undefined(), response: listOf(LedgerEntrySchema) },
  { method: 'POST', path: '/v1/ledger/allocations', request: z.strictObject({ ledgerEntryId: ulidish, obligationId: ulidish, amount: z.unknown() }), response: z.unknown() },
  { method: 'GET', path: '/v1/monitors', request: z.undefined(), response: listOf(MonitorSchema) },
  { method: 'POST', path: '/v1/monitors', request: z.unknown(), response: objectResponse(MonitorSchema) },
  { method: 'PATCH', path: '/v1/monitors/{id}', request: z.unknown(), response: objectResponse(MonitorSchema) },
  { method: 'POST', path: '/v1/decisions/{id}/first-choice', request: z.strictObject({ firstChoice: z.string() }), response: objectResponse(EpisodeSchema) },
  { method: 'POST', path: '/v1/decisions/{id}/final', request: z.strictObject({ finalChoice: z.string(), changeReason: z.string().optional(), reviewDate: z.string() }), response: objectResponse(EpisodeSchema) },
  { method: 'GET', path: '/v1/memory/episodes', request: z.undefined(), response: listOf(EpisodeSchema) },
  { method: 'PATCH', path: '/v1/memory/episodes/{id}', request: z.unknown(), response: objectResponse(EpisodeSchema) },
  { method: 'POST', path: '/v1/episodes/{id}/revoke', request: z.strictObject({ permissions: z.array(z.string()) }), response: z.unknown() },
  { method: 'GET', path: '/v1/scorecard', request: z.undefined(), response: z.unknown() },
  { method: 'POST', path: '/v1/actions/prepare', request: z.unknown(), response: objectResponse(z.strictObject({ action: ActionSchema, details: z.unknown() })) },
  { method: 'POST', path: '/v1/actions/{id}/approve', request: z.strictObject({ approverId: ulidish, expectedRevision: z.number().int().min(1) }), response: z.unknown() },
  { method: 'POST', path: '/v1/actions/{id}/reject', request: z.strictObject({ reason: z.string() }), response: objectResponse(ActionSchema) },
  { method: 'POST', path: '/v1/actions/{id}/handoff', request: z.strictObject({ channel: z.string(), authorizationId: z.string().min(1) }), response: objectResponse(z.strictObject({ action: ActionSchema, handoff: z.unknown() })) },
  { method: 'GET', path: '/v1/actions/{id}', request: z.undefined(), response: objectResponse(ActionSchema) },
  { method: 'GET', path: '/v1/actions', request: z.undefined(), response: objectResponse(z.strictObject({ actions: z.array(ActionSchema), inbox: z.array(ActionSchema) })) },
  { method: 'POST', path: '/v1/voice/questions', request: z.strictObject({ transcript: z.string() }), response: z.unknown() },
  { method: 'GET', path: '/v1/documents/{id}', request: z.undefined(), response: z.unknown() },
  { method: 'GET', path: '/v1/drafts/endpoints', request: z.undefined(), response: z.unknown() },
  { method: 'POST', path: '/v1/check-ins/run', request: z.undefined(), response: z.unknown() },
  { method: 'POST', path: '/v1/drafts', request: z.strictObject({ caseId: z.string().regex(/^case_[0-9A-HJKMNP-TV-Z]{26}$/).optional(), purpose: z.enum(['reply', 'reminder', 'notice', 'quote_request']), route: z.enum(['text_with_preview', 'local']), previewedText: z.string(), previewHash: z.string() }), response: z.unknown() },
  { method: 'GET', path: '/v1/lock', request: z.undefined(), response: objectResponse(z.strictObject({ locked: z.boolean() })) },
  { method: 'POST', path: '/v1/lock', request: z.strictObject({ reason: z.string() }), response: objectResponse(z.strictObject({ locked: z.boolean() })) },
  { method: 'POST', path: '/v1/unlock', request: z.strictObject({ proof: z.string() }), response: objectResponse(z.strictObject({ locked: z.boolean() })) },
  { method: 'POST', path: '/v1/backup', request: z.strictObject({ vaultId: ulidish }), response: z.unknown() },
  { method: 'POST', path: '/v1/restore', request: z.strictObject({ backupBase64: z.string(), recoveryKey: z.string() }), response: z.unknown() },
  { method: 'GET', path: '/v1/audit', request: z.undefined(), response: listOf(AuditEntrySchema) },
  // Chat thread (docs/design/CHAT-UI.md section 3.2; docs/DECISIONS.md D-thread-routes).
  // Query parameters are listed in THREAD_QUERY. `unread` is matched before `{id}`: thread ids
  // always start with `thr_`. requestId comes from RequestContext; writes to an existing thread
  // need expectedRevision.
  { method: 'GET', path: '/v1/threads', request: z.undefined(), response: objectResponse(z.strictObject({ threads: z.array(ThreadSchema), cursor: z.union([z.string().min(1), z.null()]) })) },
  { method: 'POST', path: '/v1/threads', request: z.strictObject({ workspaceId }), response: objectResponse(ThreadSchema) },
  { method: 'GET', path: '/v1/threads/unread', request: z.undefined(), response: objectResponse(z.strictObject({ counts: z.record(ThreadIdSchema, z.number().int().min(0)) })) },
  { method: 'GET', path: '/v1/threads/{id}', request: z.undefined(), response: objectResponse(z.strictObject({ thread: ThreadSchema, messages: z.array(MessageSchema).max(THREAD_PAGE_SIZE), hasMore: z.boolean() })) },
  { method: 'PATCH', path: '/v1/threads/{id}', request: threadPatch, response: objectResponse(ThreadSchema) },
  { method: 'GET', path: '/v1/threads/{id}/messages', request: z.undefined(), response: objectResponse(z.strictObject({ messages: z.array(MessageSchema).max(THREAD_PAGE_SIZE), hasMore: z.boolean() })) },
  { method: 'POST', path: '/v1/threads/{id}/messages', request: postMessage, response: objectResponse(z.strictObject({ messageId: MessageIdSchema, replyId: MessageIdSchema })) },
  { method: 'GET', path: '/v1/threads/{id}/events', request: z.undefined(), response: objectResponse(z.strictObject({ frames: z.array(ThreadStreamFrameSchema), cursor: z.string().min(1) })) },
  { method: 'POST', path: '/v1/threads/{id}/messages/{mid}/stop', request: z.strictObject({}), response: objectResponse(MessageSchema) },
  { method: 'POST', path: '/v1/threads/{id}/messages/{mid}/parts/{pid}/retry', request: z.strictObject({}), response: objectResponse(z.strictObject({ part: MessagePartSchema })) },
  { method: 'POST', path: '/v1/threads/{id}/choices', request: z.strictObject({ messageId: MessageIdSchema, index: z.number().int().min(0).max(MAX_CHOICES - 1) }), response: objectResponse(z.strictObject({ messageId: MessageIdSchema, replyId: MessageIdSchema })) },
  { method: 'GET', path: '/v1/thread-links', request: z.undefined(), response: listOf(ThreadLinkSchema) },
] as const;

// Query parameters of the thread GET routes (all optional strings unless noted).
export const THREAD_QUERY = {
  '/v1/threads': ['workspace', 'archived', 'cursor'],
  '/v1/threads/{id}/messages': ['before', 'limit'],
  '/v1/threads/{id}/events': ['cursor'],
  '/v1/thread-links': ['objectType', 'objectId'],
} as const;

export type RouteTable = typeof ROUTES;
