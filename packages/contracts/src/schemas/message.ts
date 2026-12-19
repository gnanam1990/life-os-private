import { z } from 'zod';
import { ErrorSchema } from './error.js';
import {
  ChoiceIntentSchema,
  CopyKeySchema,
  IdRefsSchema,
  ModelLineTextSchema,
  RecordIdSchema,
} from './thread-intent.js';

// Messages and their parts (docs/design/CHAT-UI.md section 3.1). No app part carries an
// amount or a name: figures are loaded by id inside cards and rendered through Amount/Masked.

const ulid = '[0-9A-HJKMNP-TV-Z]{26}';
const isoTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/);
export const PartIdSchema = z.string().regex(new RegExp(`^part_${ulid}$`));
export const MessageIdSchema = z.string().regex(new RegExp(`^msg_${ulid}$`));
export const ThreadIdSchema = z.string().regex(new RegExp(`^thr_${ulid}$`));

export const OWNER_TEXT_MAX_LENGTH = 8000;
export const MAX_ATTACHMENTS = 10;
export const MAX_CHOICES = 5;

const OwnerTextPartSchema = z.strictObject({
  id: PartIdSchema,
  kind: z.literal('owner_text'),
  // The owner's own words, stored in the vault only; masked as one block in private display.
  text: z.string().min(1).max(OWNER_TEXT_MAX_LENGTH),
});

const AttachmentPartSchema = z.strictObject({
  id: PartIdSchema,
  kind: z.literal('attachment'),
  sourceId: z.string().regex(new RegExp(`^src_${ulid}$`)),
  mime: z.string().min(1),
  pages: z.number().int().min(1).optional(),
});

// A line written by code: a key into the copy table plus id refs the UI fills through Amount.
const CodeLinePartSchema = z.strictObject({
  id: PartIdSchema,
  kind: z.literal('line'),
  origin: z.literal('code'),
  key: CopyKeySchema,
  refs: IdRefsSchema,
});

// A short line written by the model, kept only after the core's leak scan passed and only on a
// route that allows text. `fallbackKey` is the code line shown instead wherever model text may
// not be shown (for example after the workspace route changes to states_only or none).
const ModelLinePartSchema = z.strictObject({
  id: PartIdSchema,
  kind: z.literal('line'),
  origin: z.literal('model'),
  text: ModelLineTextSchema,
  fallbackKey: CopyKeySchema,
});

export const StepStateSchema = z.enum(['waiting', 'running', 'done', 'failed', 'not_set_up', 'not_started']);

const StepPartSchema = z.strictObject({
  id: PartIdSchema,
  kind: z.literal('step'),
  label: CopyKeySchema,
  state: StepStateSchema,
  callId: z.string().regex(new RegExp(`^call_${ulid}$`)).optional(),
  ms: z.number().int().min(0).optional(),
});

export const CardTemplateSchema = z.enum(['summary', 'item', 'board', 'sealed', 'status', 'form']);
export type CardTemplate = z.infer<typeof CardTemplateSchema>;

export const CardRefKindSchema = z.enum([
  'case',
  'offer',
  'repair_shop',
  'evidence',
  'quote',
  'envelope',
  'trip_component',
  'scenario',
  'opinion',
  'decision',
  'watch',
  'observation',
  'outbound_call',
  'action',
  'draft',
  'asset',
  'source',
  'document_reading',
  'workspace',
  'episode',
  'alert',
]);
export type CardRefKind = z.infer<typeof CardRefKindSchema>;

export const CardRefSchema = z.strictObject({ kind: CardRefKindSchema, id: RecordIdSchema });
export type CardRef = z.infer<typeof CardRefSchema>;

// The sealed template is reserved for these fixed views (DIRECTION, CHAT-UI section 1.5).
export const SEALED_CARD_TYPES = ['decide', 'approval', 'recovery_key', 'lock'] as const;

const CardPartSchema = z
  .strictObject({
    id: PartIdSchema,
    kind: z.literal('card'),
    template: CardTemplateSchema,
    cardType: CopyKeySchema,
    ref: CardRefSchema,
    revisionAtPost: z.number().int().min(1).optional(),
  })
  .refine(
    (p) => p.template !== 'sealed' || (SEALED_CARD_TYPES as readonly string[]).includes(p.cardType),
    { message: 'the sealed template is only for decide, approval, recovery_key and lock', path: ['cardType'] },
  );

export const FallbackReasonSchema = z.enum([
  'generator_unavailable',
  'not_set_up',
  'endpoint_unreachable',
  'invalid_twice',
  'route_none',
]);

// A generated OpenUI block from the existing screen pipeline: a validated program, or the
// Standard view with its reason. Exactly one of the two.
const OpenUiPartSchema = z
  .strictObject({
    id: PartIdSchema,
    kind: z.literal('openui'),
    caseId: z.string().regex(new RegExp(`^case_${ulid}$`)),
    group: z.string().min(1),
    program: z.string().min(1).optional(),
    fallback: FallbackReasonSchema.optional(),
  })
  .refine((p) => (p.program === undefined) !== (p.fallback === undefined), {
    message: 'an openui part carries either a program or a fallback reason',
  });

const ChoicesPartSchema = z.strictObject({
  id: PartIdSchema,
  kind: z.literal('choices'),
  options: z
    .array(z.strictObject({ intent: ChoiceIntentSchema, refs: IdRefsSchema, label: CopyKeySchema }))
    .min(1)
    .max(MAX_CHOICES),
});

const ErrorPartSchema = z.strictObject({
  id: PartIdSchema,
  kind: z.literal('error'),
  code: ErrorSchema.shape.code,
  partRef: PartIdSchema.optional(),
  retryable: z.boolean(),
});

export const MessagePartSchema = z.union([
  OwnerTextPartSchema,
  AttachmentPartSchema,
  CodeLinePartSchema,
  ModelLinePartSchema,
  StepPartSchema,
  CardPartSchema,
  OpenUiPartSchema,
  ChoicesPartSchema,
  ErrorPartSchema,
]);
export type MessagePart = z.infer<typeof MessagePartSchema>;
export type MessagePartKind = MessagePart['kind'];

const OWNER_PART_KINDS: readonly MessagePartKind[] = ['owner_text', 'attachment'];

export const MessageStatusSchema = z.enum(['pending', 'running', 'complete', 'stopped', 'failed']);
export type MessageStatus = z.infer<typeof MessageStatusSchema>;

export const MessageSchema = z
  .strictObject({
    id: MessageIdSchema,
    threadId: ThreadIdSchema,
    seq: z.number().int().min(1),
    role: z.enum(['owner', 'app']),
    status: MessageStatusSchema,
    origin: z.enum(['owner', 'reply', 'scheduler']),
    replyTo: z.union([MessageIdSchema, z.null()]),
    requestId: z.string().min(1),
    parts: z.array(MessagePartSchema),
    createdAt: isoTime,
    updatedAt: isoTime,
  })
  .superRefine((m, ctx) => {
    if ((m.role === 'owner') !== (m.origin === 'owner')) {
      ctx.addIssue({ code: 'custom', message: 'role owner goes with origin owner, role app with reply or scheduler', path: ['origin'] });
    }
    m.parts.forEach((p, i) => {
      const ownerKind = OWNER_PART_KINDS.includes(p.kind);
      if (m.role === 'owner' && !ownerKind) {
        ctx.addIssue({ code: 'custom', message: 'an owner message holds only owner_text and attachment parts', path: ['parts', i] });
      }
      if (m.role === 'app' && ownerKind) {
        ctx.addIssue({ code: 'custom', message: 'an app message never holds owner_text or attachment parts', path: ['parts', i] });
      }
    });
    if (m.role === 'owner' && m.parts.filter((p) => p.kind === 'attachment').length > MAX_ATTACHMENTS) {
      ctx.addIssue({ code: 'custom', message: `at most ${MAX_ATTACHMENTS} attachments`, path: ['parts'] });
    }
    if (m.role === 'app' && m.replyTo === null && m.origin === 'reply') {
      ctx.addIssue({ code: 'custom', message: 'a reply names the owner message it answers', path: ['replyTo'] });
    }
  });
export type Message = z.infer<typeof MessageSchema>;
