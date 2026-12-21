import { CircleNotchIcon, FilePdfIcon, WarningIcon, XIcon } from '@phosphor-icons/react';
import { cn } from '../../components/ui/cn.js';
import { ImportMessage } from './reader-help.js';

// 64px tiles above the field: an image thumbnail or a PDF icon, a remove button, and the state
// of the import ("Reading…", or "Could not read this file" with Try again and Enter details by hand).

export interface Attachment {
  localId: string;
  name: string;
  mime: string;
  state: 'reading' | 'ready' | 'failed';
  sourceId?: string;
  previewUrl?: string;
  message?: string;
}

interface AttachmentTilesProps {
  items: readonly Attachment[];
  onRemove: (localId: string) => void;
  onRetry: (localId: string) => void;
  /** "Enter details by hand" on a failed tile: the owner types the invoice fields instead. */
  onManualEntry?: ((localId: string) => void) | undefined;
}

export function AttachmentTiles({ items, onRemove, onRetry, onManualEntry }: AttachmentTilesProps) {
  if (items.length === 0) return null;
  return (
    <ul aria-label="Attachments" className="flex flex-wrap gap-2 px-3 pt-3">
      {items.map((a) => (
        <li key={a.localId} className={cn('flex max-w-full items-center gap-2', a.state === 'failed' && 'w-full')}>
          <span className="relative block size-16 shrink-0 overflow-hidden rounded-tag border border-line bg-raised">
            {a.previewUrl !== undefined && a.mime.startsWith('image/') ? (
              <img src={a.previewUrl} alt="" className="size-full object-cover" />
            ) : (
              <span className="flex size-full items-center justify-center text-ink-2">
                <FilePdfIcon aria-hidden="true" className="size-7" />
              </span>
            )}
            {a.state === 'reading' ? (
              <span className="absolute inset-0 flex items-center justify-center bg-card/70">
                <CircleNotchIcon aria-hidden="true" className="size-5 animate-spin text-ink-2 [animation-duration:1s] motion-reduce:animate-none" />
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => onRemove(a.localId)}
              aria-label={`Remove ${a.name}`}
              className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-pill border border-line bg-card text-ink transition-colors duration-(--lo-dur-2) hover:bg-raised"
            >
              <XIcon aria-hidden="true" className="size-3.5" />
            </button>
          </span>
          <span className={cn('flex min-w-0 flex-1 flex-col text-small', a.state === 'failed' ? 'text-ink' : 'text-ink-2')}>
            <span className="truncate text-ink">{a.name}</span>
            {a.state === 'reading' ? <span role="status">Reading…</span> : null}
            {a.state === 'ready' ? <span>Ready</span> : null}
            {a.state === 'failed' ? (
              <span role="alert" className="flex flex-wrap items-start gap-x-2 gap-y-1">
                <WarningIcon aria-hidden="true" className="mt-1 size-4 shrink-0 text-danger" />
                <span className="min-w-0 flex-1">
                  <ImportMessage text={a.message ?? 'Could not read this file.'} />
                </span>
                <span className="flex flex-wrap gap-x-3">
                  <button type="button" onClick={() => onRetry(a.localId)} className="underline underline-offset-4">
                    Try again
                  </button>
                  {onManualEntry !== undefined ? (
                    <button type="button" onClick={() => onManualEntry(a.localId)} className="underline underline-offset-4">
                      Enter details by hand
                    </button>
                  ) : null}
                </span>
              </span>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
