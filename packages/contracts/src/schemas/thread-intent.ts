import { z } from 'zod';

// Closed intent set for a typed owner message (docs/design/CHAT-UI.md section 3.4).
// Code rules pick one first; the "Read a message" model call may only answer with one of these.
export const ThreadIntentSchema = z.enum([
  'open_case_from_attachment',
  'open_case',
  'add_quote',
  'set_envelope',
  'add_trip_component',
  'lookup_prices',
  'lookup_repair_shops',
  'show_compare',
  'show_plan_impact',
  'show_opinions',
  'decide',
  'record_outcome',
  'watch',
  'show_receipt',
  'show_today',
  'show_approvals',
  'draft_message',
  'question_about_document',
  'help',
]);
export type ThreadIntent = z.infer<typeof ThreadIntentSchema>;

// A choice button may also offer "Something else", which opens the Library and runs nothing.
export const ChoiceIntentSchema = z.union([ThreadIntentSchema, z.literal('open_library')]);
export type ChoiceIntent = z.infer<typeof ChoiceIntentSchema>;

// Snake-case key into a code-owned table (copy keys, step labels, card types, slot names).
export const CopyKeySchema = z.string().regex(/^[a-z][a-z0-9_]{0,63}$/);
export type CopyKey = z.infer<typeof CopyKeySchema>;

// Any record id of the form prefix_ULID. Refs carry ids only, never a value.
export const RecordIdSchema = z.string().regex(/^[a-z]+_[0-9A-HJKMNP-TV-Z]{26}$/);

// Map of a copy-table slot name to a record id.
export const IdRefsSchema = z.record(CopyKeySchema, RecordIdSchema);
export type IdRefs = z.infer<typeof IdRefsSchema>;

// Model-written reply prose (owner ruling of 2026-12-19, docs/DECISIONS.md D-reply-prose).
// The contract refuses any digit, currency sign, "@" or URL scheme, so a stored model line can
// carry no amount, price, date of money, account number or address. Names are checked in the
// core before storing (the line is replaced by a code line when that check fails).
export const MODEL_LINE_MAX_LENGTH = 280;
export const ModelLineTextSchema = z
  .string()
  .min(1)
  .max(MODEL_LINE_MAX_LENGTH)
  .regex(/^[^0-9$€£₹¥@]*$/, 'model line may not carry digits, currency signs or "@"')
  .refine((t) => !/\b[a-z][a-z0-9+.-]*:\/\//i.test(t), 'model line may not carry a URL');

// Token the slot masker writes in place of a value code extracted, e.g. "[slot_1]".
export const SlotTokenSchema = z.string().regex(/^\[slot_[1-9][0-9]?\]$/);

// Output of the "Read a message" model call (CHAT-UI section 3.4). Anything else is dropped.
export const ReadMessageOutputSchema = z.strictObject({
  intent: ThreadIntentSchema,
  slotRefs: z.record(CopyKeySchema, SlotTokenSchema),
  replyText: ModelLineTextSchema.optional(),
});
export type ReadMessageOutput = z.infer<typeof ReadMessageOutputSchema>;
