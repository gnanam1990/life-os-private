import { createContext, useContext } from 'react';
import type { Message } from '@lifeos/contracts';

// The owner's own words that a reply answers. A form card in that reply starts from the values
// code reads in them (formPrefill), which the owner checks before saving.

export const ReplyTextContext = createContext<string | null>(null);

export function useReplyText(): string | null {
  return useContext(ReplyTextContext);
}

/** The typed text of the owner message `replyTo` names, or null. */
export function ownerTextOf(messages: readonly Message[], replyTo: string | null): string | null {
  if (replyTo === null) return null;
  const owner = messages.find((m) => m.id === replyTo && m.role === 'owner');
  if (owner === undefined) return null;
  const text = owner.parts.flatMap((p) => (p.kind === 'owner_text' ? [p.text] : [])).join('\n');
  return text.length > 0 ? text : null;
}
