import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { PushPinIcon, PushPinSlashIcon, ReceiptIcon, XIcon } from '@phosphor-icons/react';
import { CASE_TABS, type CaseTab } from '../../router.js';
import { cn } from '../../components/ui/cn.js';
import { IconButton } from '../../components/ui/icon-button.js';
import { Masked } from '../../components/ui/masked.js';
import { Sheet } from '../../components/ui/sheet.js';
import { TabPanel, Tabs } from '../../components/ui/tabs.js';
import { CardFailed, CardSkeleton } from '../../components/ui/card-templates.js';
import { CaseTabView } from '../../views/case/case-page.js';
import { CardView } from '../cards/card-view.js';
import { CaseStateChip } from '../cards/case-state.js';
import { CardBoundary } from '../cards/card-view.js';
import { LEGACY_BODY } from '../legacy-body.js';
import { useThreadContext } from '../thread-context.js';
import { CANVAS_MAX, CANVAS_MIN, CANVAS_TAB_LABELS, readWidth, writeWidth } from './canvas-state.js';
import { caseTitle } from '@lifeos/core';

// The canvas (CHAT-UI 1.1 and 1.6): the case board of the thread's case. A grid column on wide
// screens (resizable 480 to 720), an overlay panel on medium, a sheet on phone. Its tab bodies
// are the existing case tab components, unchanged in behaviour.

export type CanvasMode = 'column' | 'overlay' | 'sheet';

export interface CanvasPanelProps {
  mode: CanvasMode;
  open: boolean;
  tab: CaseTab;
  keepOpen: boolean;
  onTab(tab: CaseTab): void;
  onClose(): void;
  onToggleKeepOpen(): void;
}

function ResizeHandle({ width, onWidth }: { width: number; onWidth: (w: number) => void }) {
  const start = useRef<{ x: number; w: number } | null>(null);
  const clamp = (w: number) => Math.max(CANVAS_MIN, Math.min(CANVAS_MAX, Math.round(w)));
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    start.current = { x: e.clientX, w: width };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (start.current === null) return;
    onWidth(clamp(start.current.w + (start.current.x - e.clientX)));
  };
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>): void => {
    const step = e.shiftKey ? 40 : 16;
    if (e.key === 'ArrowLeft') onWidth(clamp(width + step));
    else if (e.key === 'ArrowRight') onWidth(clamp(width - step));
    else if (e.key === 'Home') onWidth(CANVAS_MAX);
    else if (e.key === 'End') onWidth(CANVAS_MIN);
    else return;
    e.preventDefault();
  };
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize the board"
      aria-valuemin={CANVAS_MIN}
      aria-valuemax={CANVAS_MAX}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => {
        start.current = null;
      }}
      onKeyDown={onKeyDown}
      className="group absolute inset-y-0 -left-1.5 z-10 flex w-3 cursor-col-resize justify-center"
    >
      <span className="h-full w-px bg-line transition-colors duration-(--lo-dur-2) group-hover:bg-line-strong group-focus-visible:bg-ink" />
    </div>
  );
}

function PinnedStrip() {
  const { pinned } = useThreadContext();
  if (pinned.length === 0) return null;
  return (
    <section aria-label="Pinned" className="@container flex flex-col gap-2">
      <h3 className="text-caption font-medium text-ink-3">Pinned</h3>
      <div className="grid grid-cols-1 gap-3 @min-[520px]:grid-cols-2">
        {pinned.map((p) => (
          <div key={p.id} className="min-w-0">
            <CardView part={p} />
          </div>
        ))}
      </div>
    </section>
  );
}

function CanvasBody({ tab, onTab }: { tab: CaseTab; onTab: (t: CaseTab) => void }) {
  const { transport, casePayload } = useThreadContext();
  if (casePayload === null) return <p className="text-body text-ink-2">This conversation has no case yet.</p>;
  if (casePayload.state === 'loading') return <CardSkeleton template="board" />;
  if (casePayload.state === 'error')
    return <CardFailed onRetry={casePayload.reload} detail={casePayload.message} />;
  const data = casePayload.data;
  return (
    <div data-canvas className="flex flex-col gap-6">
      <PinnedStrip />
      <Tabs
        label="Board sections"
        value={tab}
        onValueChange={(v) => onTab(v as CaseTab)}
        items={CASE_TABS.map((t) => ({ value: t, label: CANVAS_TAB_LABELS[t] }))}
      >
        {CASE_TABS.map((t) => (
          <TabPanel key={t} value={t}>
            {t === tab ? (
              <CardBoundary>
                <div className={LEGACY_BODY}>
                  <CaseTabView tab={t} transport={transport} data={data} reload={casePayload.reload} />
                </div>
              </CardBoundary>
            ) : null}
          </TabPanel>
        ))}
      </Tabs>
    </div>
  );
}

function CanvasHeader({
  keepOpen,
  onClose,
  onToggleKeepOpen,
  onTab,
  titleId,
}: {
  keepOpen: boolean;
  onClose(): void;
  onToggleKeepOpen(): void;
  onTab(t: CaseTab): void;
  titleId: string;
}) {
  const { casePayload } = useThreadContext();
  const data = casePayload?.state === 'ready' ? casePayload.data : null;
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-4">
      <h2 id={titleId} className="min-w-0 flex-1 truncate text-card-title text-ink">
        {data !== null ? <Masked>{caseTitle(data.case.objective)}</Masked> : 'Board'}
      </h2>
      {data !== null ? <CaseStateChip state={data.case.state} detailed /> : null}
      <IconButton
        size="sm"
        label="Receipt"
        icon={<ReceiptIcon aria-hidden="true" />}
        onClick={() => onTab('receipt')}
      />
      <IconButton
        size="sm"
        label={keepOpen ? 'Stop keeping the board open' : 'Keep the board open'}
        aria-pressed={keepOpen}
        icon={keepOpen ? <PushPinSlashIcon aria-hidden="true" /> : <PushPinIcon aria-hidden="true" />}
        onClick={onToggleKeepOpen}
      />
      <IconButton size="sm" label="Close the board" icon={<XIcon aria-hidden="true" />} onClick={onClose} />
    </header>
  );
}

export function useCanvasWidth(): [number, (w: number) => void] {
  const [width, setWidth] = useState<number>(() => readWidth());
  const update = useCallback((w: number) => {
    setWidth(w);
    writeWidth(w);
  }, []);
  return [width, update];
}

export function CanvasPanel({
  mode,
  open,
  tab,
  keepOpen,
  onTab,
  onClose,
  onToggleKeepOpen,
}: CanvasPanelProps) {
  const [width, setWidth] = useCanvasWidth();
  const titleId = 'canvas-title';

  useEffect(() => {
    if (!open || mode !== 'overlay') return undefined;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, mode, onClose]);

  if (mode === 'sheet') {
    return (
      <Sheet open={open} onOpenChange={(o) => (o ? undefined : onClose())} title={<BoardTitle />}>
        <CanvasBody tab={tab} onTab={onTab} />
      </Sheet>
    );
  }
  if (!open) return null;
  return (
    <>
      {mode === 'overlay' ? (
        // The thread behind the overlay dims; a click on it closes the board (Escape does too).
        // Both sit inside the conversation area, below the top bar and any banner: fixed to the
        // window, the panel covered the lock banner's unlock button (acceptance 0.1.0).
        <div
          aria-hidden="true"
          onClick={onClose}
          className="absolute inset-0 z-20 animate-fade-in bg-ink/20 motion-reduce:animate-none dark:bg-page/60"
        />
      ) : null}
      <section
        aria-labelledby={titleId}
        style={mode === 'column' ? { width } : undefined}
        className={cn(
          'flex min-h-0 flex-col bg-page',
          mode === 'column'
            ? 'relative shrink-0 border-l border-line'
            : 'absolute inset-y-0 right-0 z-30 w-[min(560px,calc(100%-80px))] animate-slide-in-end border-l border-line shadow-float motion-reduce:animate-none',
        )}
      >
        {mode === 'column' ? <ResizeHandle width={width} onWidth={setWidth} /> : null}
        <CanvasHeader
          keepOpen={keepOpen}
          onClose={onClose}
          onToggleKeepOpen={onToggleKeepOpen}
          onTab={onTab}
          titleId={titleId}
        />
        <div className="min-h-0 flex-1 overflow-y-auto p-6 [scrollbar-gutter:stable]">
          <CanvasBody tab={tab} onTab={onTab} />
        </div>
      </section>
    </>
  );
}

function BoardTitle() {
  const { casePayload } = useThreadContext();
  return casePayload?.state === 'ready' ? <Masked>{caseTitle(casePayload.data.case.objective)}</Masked> : <>Board</>;
}
