import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { CardPart, Workspace } from './types.js';
import { apiGet, hasList, type ApiResult } from '../api.js';
import type { Transport } from '../transport.js';
import { useLoad, type Loaded } from '../use-load.js';
import type { CasePayload } from '../views/case/case-data.js';
import type { CanvasTab } from './canvas/canvas-state.js';

// What every card in one thread shares: the transport, the thread's case (loaded once by id,
// so a card shows the current figures, not a copy), the workspace list, and the canvas and
// pin controls. Cards never hold values themselves; they read records from here by ref.

export interface ThreadContextValue {
  transport: Transport;
  threadId: string | null;
  caseId: string | null;
  casePayload: (Loaded<CasePayload> & { reload: () => void }) | null;
  workspaces: readonly Workspace[];
  openBoard(tab?: CanvasTab): void;
  openReceipt(callId?: string): void;
  pinned: readonly CardPart[];
  togglePin(part: CardPart): void;
  isPinned(partId: string): boolean;
}

const ThreadContext = createContext<ThreadContextValue | null>(null);

export function useThreadContext(): ThreadContextValue {
  const value = useContext(ThreadContext);
  if (value === null) throw new Error('thread cards must be inside ThreadProvider');
  return value;
}

/** Same as useThreadContext, but null outside a thread (the gallery, a Library page). */
export function useOptionalThreadContext(): ThreadContextValue | null {
  return useContext(ThreadContext);
}

const PIN_KEY = 'lifeos.chat.pins.';

function readPins(threadId: string | null): CardPart[] {
  if (threadId === null || typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PIN_KEY + threadId);
    const parsed = raw === null ? [] : (JSON.parse(raw) as unknown);
    return Array.isArray(parsed) ? (parsed as CardPart[]).slice(0, 4) : [];
  } catch {
    return [];
  }
}

export function loadCase(transport: Transport, caseId: string): Promise<ApiResult<CasePayload>> {
  return apiGet<CasePayload>(transport, `/v1/cases/${caseId}`, (d) => hasList('offers')(d) && hasList('documents')(d));
}

function useCasePayload(transport: Transport, caseId: string | null) {
  const loaded = useLoad<CasePayload | null>(
    () => (caseId === null ? Promise.resolve({ ok: true as const, data: null, meta: {} }) : loadCase(transport, caseId)),
    caseId ?? 'none',
  );
  if (caseId === null) return null;
  // Right after a case opens, the last result is still the empty one for "no case": loading.
  if (loaded.state === 'ready' && (loaded.data === null || loaded.data.case.id !== caseId)) return { state: 'loading' as const, reload: loaded.reload };
  return loaded as Loaded<CasePayload> & { reload: () => void };
}

export function ThreadProvider({
  transport,
  threadId,
  caseId,
  workspaces,
  openBoard,
  openReceipt,
  children,
}: {
  transport: Transport;
  threadId: string | null;
  caseId: string | null;
  workspaces: readonly Workspace[];
  openBoard: (tab?: CanvasTab) => void;
  openReceipt: (callId?: string) => void;
  children: ReactNode;
}) {
  const casePayload = useCasePayload(transport, caseId);
  const [pins, setPins] = useState<{ threadId: string | null; parts: CardPart[] }>(() => ({ threadId, parts: readPins(threadId) }));
  const pinned = pins.threadId === threadId ? pins.parts : readPins(threadId);

  const togglePin = useCallback(
    (part: CardPart) => {
      const current = pins.threadId === threadId ? pins.parts : readPins(threadId);
      const next = current.some((p) => p.id === part.id) ? current.filter((p) => p.id !== part.id) : [...current, part].slice(-4);
      setPins({ threadId, parts: next });
      // Pins hold part ids and refs only, never a value.
      if (threadId !== null) localStorage.setItem(PIN_KEY + threadId, JSON.stringify(next));
    },
    [pins, threadId],
  );

  const value = useMemo<ThreadContextValue>(
    () => ({
      transport,
      threadId,
      caseId,
      casePayload,
      workspaces,
      openBoard,
      openReceipt,
      pinned,
      togglePin,
      isPinned: (partId) => pinned.some((p) => p.id === partId),
    }),
    [transport, threadId, caseId, casePayload, workspaces, openBoard, openReceipt, pinned, togglePin],
  );
  return <ThreadContext.Provider value={value}>{children}</ThreadContext.Provider>;
}
