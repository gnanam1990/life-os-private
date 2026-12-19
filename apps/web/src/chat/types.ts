import type { MessagePart, Workspace } from '@lifeos/contracts';

// Narrowed part types of the thread contract (packages/contracts/src/schemas/message.ts).
export type PartOf<K extends MessagePart['kind']> = Extract<MessagePart, { kind: K }>;
export type CardPart = PartOf<'card'>;
export type LinePart = PartOf<'line'>;
export type StepPart = PartOf<'step'>;
export type ChoicesPart = PartOf<'choices'>;
export type ErrorPart = PartOf<'error'>;
export type OpenUiPart = PartOf<'openui'>;
export type AttachmentPart = PartOf<'attachment'>;

export type { Workspace };
