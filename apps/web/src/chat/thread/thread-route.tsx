import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Workspace } from '@lifeos/contracts';
import type { CaseTab } from '../../router.js';
import type { Transport } from '../../transport.js';
import type { CanvasMode } from '../canvas/canvas-panel.js';
import { Lazy, lazyNamed } from '../../lazy-route.js';
import { readCanvas, shouldAutoOpen, writeCanvas, type CanvasState } from '../canvas/canvas-state.js';
import { useThread } from '../data/use-thread.js';
import { ThreadProvider } from '../thread-context.js';
import { useWidthClass } from '../use-media.js';
import { ThreadView } from './thread-view.js';

// One conversation: the thread column and, when the thread has a case, its board. The hash
// holds whether the board is open and on which tab (#/t/{id}/board/{tab}), so links and the
// back button work; per-thread memory (opened once, keep open) lives in canvas-state.

// The board (case tabs, plan impact, decide) loads only for a thread that has a case.
const CanvasPanel = lazyNamed(() => import('../canvas/canvas-panel.js'), 'CanvasPanel');

export interface ThreadRouteProps {
  transport: Transport;
  threadId: string;
  board: CaseTab | null;
  workspaces: readonly Workspace[];
  disabledReason: string | null;
  /** Tells the shell the thread's title and case once loaded. */
  onLoaded?: ((info: { title: string; caseId: string | null; workspaceId: string }) => void) | undefined;
}

function setHash(hash: string, replace: boolean): void {
  if (window.location.hash === hash) return;
  if (replace && typeof history.replaceState === 'function') {
    history.replaceState(null, '', hash);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else window.location.hash = hash;
}

export function ThreadRoute({ transport, threadId, board, workspaces, disabledReason, onLoaded }: ThreadRouteProps) {
  const thread = useThread(transport, threadId);
  const widthClass = useWidthClass();
  const [memory, setMemory] = useState<CanvasState>(() => readCanvas(threadId));
  const t = thread.data.thread;
  const caseId = t?.caseId ?? null;
  const workspace = workspaces.find((w) => w.id === t?.workspaceId) ?? null;
  const mode: CanvasMode = widthClass === 'wide' ? 'column' : widthClass === 'medium' ? 'overlay' : 'sheet';

  useEffect(() => setMemory(readCanvas(threadId)), [threadId]);
  useEffect(() => {
    if (t !== null) onLoaded?.({ title: t.title, caseId: t.caseId, workspaceId: t.workspaceId });
  }, [t, onLoaded]);

  const remember = useCallback(
    (next: CanvasState) => {
      setMemory(next);
      writeCanvas(threadId, next);
    },
    [threadId],
  );

  const openBoard = useCallback(
    (tab?: CaseTab) => {
      if (caseId === null) return;
      const next = tab ?? board ?? memory.tab;
      remember({ ...memory, open: true, tab: next });
      setHash(`#/t/${threadId}/board/${next}`, false);
    },
    [caseId, board, memory, remember, threadId],
  );
  const openReceipt = useCallback(() => openBoard('receipt'), [openBoard]);
  const close = useCallback(() => {
    remember({ ...memory, open: false, keepOpen: false });
    setHash(`#/t/${threadId}`, false);
  }, [memory, remember, threadId]);

  // Keep open: a thread whose board the owner pinned opens with it.
  useEffect(() => {
    if (caseId !== null && board === null && memory.keepOpen && widthClass === 'wide') setHash(`#/t/${threadId}/board/${memory.tab}`, true);
  }, [caseId, board, memory.keepOpen, memory.tab, threadId, widthClass]);

  // The first board on a wide screen opens the canvas once per thread.
  const hasBoard = useMemo(() => thread.data.messages.some((m) => m.parts.some((p) => (p.kind === 'card' && p.template === 'board') || p.kind === 'openui')), [thread.data.messages]);
  useEffect(() => {
    if (caseId === null || board !== null) return;
    if (shouldAutoOpen(memory, hasBoard, widthClass === 'wide')) {
      remember({ ...memory, open: true, autoOpened: true });
      setHash(`#/t/${threadId}/board/${memory.tab}`, true);
    }
  }, [caseId, board, hasBoard, memory, remember, threadId, widthClass]);

  const open = caseId !== null && board !== null;
  return (
    <ThreadProvider transport={transport} threadId={threadId} caseId={caseId} workspaces={workspaces} openBoard={openBoard} openReceipt={openReceipt}>
      {/* relative: the overlay board is placed inside this area, never over the banner above it. */}
      <div className="relative flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <ThreadView transport={transport} thread={thread} workspace={workspace} disabledReason={disabledReason} />
        </div>
        {caseId !== null ? (
          <Lazy fallback={null}>
          <CanvasPanel
            mode={mode}
            open={open}
            tab={board ?? memory.tab}
            keepOpen={memory.keepOpen}
            onTab={(tab) => {
              remember({ ...memory, tab });
              setHash(`#/t/${threadId}/board/${tab}`, true);
            }}
            onClose={close}
            onToggleKeepOpen={() => remember({ ...memory, keepOpen: !memory.keepOpen })}
          />
          </Lazy>
        ) : null}
      </div>
    </ThreadProvider>
  );
}
