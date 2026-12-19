// The first message of a new conversation: the new-chat page creates the thread, leaves the
// message here and opens the thread, which sends it with its optimistic bubble and retry.
// Held in memory for one navigation only; nothing is stored.

export interface FirstMessage {
  text: string;
  attachments: readonly { sourceId: string; mime: string }[];
  previewShown?: true;
}

const waiting = new Map<string, FirstMessage>();

export function leaveFirstMessage(threadId: string, message: FirstMessage): void {
  waiting.set(threadId, message);
}

export function takeFirstMessage(threadId: string): FirstMessage | null {
  const message = waiting.get(threadId) ?? null;
  waiting.delete(threadId);
  return message;
}
