import { useRef } from 'react';

/**
 * Tells which ids arrived after the list first rendered, so only new messages and cards animate
 * in. What was already there when a conversation opens shows at once (no entrance on load).
 * Resets when `scope` changes (another conversation).
 */
export function useArrivals(ids: readonly string[], scope: string | null): (id: string) => boolean {
  const seen = useRef<{ scope: string | null; ids: ReadonlySet<string> } | null>(null);
  if (seen.current === null || seen.current.scope !== scope) seen.current = { scope, ids: new Set(ids) };
  const initial = seen.current.ids;
  return (id) => !initial.has(id);
}
