import { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowUpIcon, CameraIcon, FileArrowUpIcon, MicrophoneIcon, PaperclipIcon, StopIcon } from '@phosphor-icons/react';
import type { Workspace } from '@lifeos/contracts';
import { cn } from '../../components/ui/cn.js';
import type { MenuEntry } from '../../components/ui/dropdown-menu.js';
import { DropdownMenu } from '../../components/ui/dropdown-menu-lazy.js';
import { IconButton } from '../../components/ui/icon-button.js';
import { LazySheet } from '../../components/ui/sheet-lazy.js';
import { describeFailure } from '../../api.js';
import { speechConfigured } from '../../features/voice/speech-config.js';
import { Lazy, lazyNamed } from '../../lazy-route.js';
import type { Transport } from '../../transport.js';
import { maskSlots } from '@lifeos/core';
import { COMPOSER_HINT, COMPOSER_HINT_SHORT, COMPOSER_LABEL, INVOICE_READER_NOT_SET_UP, ROUTE_CAPTIONS } from '../copy.js';
import { useWidthClass } from '../use-media.js';
import { sourceIdFrom, threadClient } from '../data/thread-client.js';
import { useOptionalThreadContext } from '../thread-context.js';
import { AttachmentTiles, type Attachment } from './attachment-tiles.js';
import { autosize } from './autosize.js';
import { ACCEPT_ATTR, filesFromTransfer, isAcceptedFile, MAX_ATTACHMENT_BYTES, readAsBase64 } from './paste-files.js';

// The composer (CHAT-UI 1.4). Enter sends, Shift+Enter adds a line, nothing sends while an IME
// is composing, Escape stops a running reply. Attachments go to POST /v1/imports first and the
// message carries only their source ids. The caption under it says what leaves this device.

export interface ComposerHandle {
  /** Puts text in the field (suggestions only fill; they never send). */
  fill(text: string): void;
  attach(files: readonly File[]): void;
  focus(): void;
  openFilePicker(): void;
}

// The voice flow loads when the owner first opens it.
const ComposerVoice = lazyNamed(() => import('../../features/voice/composer-voice.js'), 'ComposerVoice');

// text_with_preview: the text that Send hands to the hosted "Read a message" call is shown first.
const PREVIEW_LINE = 'Send shows the hosted model this text:';
const PREVIEW_CHARS = 140;

// When the reader fails outside a case, the owner types the invoice fields into the message.
// Field names only, the same ones the Capture tab asks for; no value is filled in.
const MANUAL_INVOICE_TEMPLATE = 'Invoice details:\nBrand: \nModel number: \nPurchase date: \nAmount paid: ';

/** The masked text exactly as the core sends it: amounts, dates and numbers become [slot_n]. */
function previewLine(text: string): string {
  const masked = maskSlots(text).masked;
  return `${PREVIEW_LINE} “${masked.slice(0, PREVIEW_CHARS)}${masked.length > PREVIEW_CHARS ? '…' : ''}”`;
}

export interface ComposerProps {
  transport: Transport;
  workspace: Workspace | null;
  /** On a new conversation the owner picks the workspace; afterwards it is fixed. */
  workspaces?: readonly Workspace[] | undefined;
  onWorkspaceChange?: ((id: string) => void) | undefined;
  /** Why sending is not possible right now (locked, offline, no workspace), shown under the field. */
  disabledReason?: string | null | undefined;
  running?: boolean | undefined;
  /** previewShown: the text_with_preview line was on screen when the owner chose Send. */
  onSend(input: { text: string; attachments: readonly { sourceId: string; mime: string }[]; previewShown?: true }): Promise<boolean>;
  onStop?: (() => void) | undefined;
  autoFocus?: boolean | undefined;
  className?: string | undefined;
}

interface PhoneCamera {
  capture(): Promise<{ mime: string; contentBase64: string }>;
}

function phoneCamera(): PhoneCamera | null {
  const camera = (globalThis as { lifeosCamera?: PhoneCamera }).lifeosCamera;
  return camera !== undefined && typeof camera.capture === 'function' ? camera : null;
}

let localCounter = 0;
const nextLocalId = (): string => `att-${Date.now().toString(36)}-${(localCounter += 1)}`;

function useAttachments(transport: Transport) {
  const client = useMemo(() => threadClient(transport), [transport]);
  const [items, setItems] = useState<Attachment[]>([]);
  const payloads = useRef(new Map<string, { mime: string; contentBase64: string; requestId: string }>());

  const patch = (localId: string, next: Partial<Attachment>): void => setItems((list) => list.map((a) => (a.localId === localId ? { ...a, ...next } : a)));

  const upload = useCallback(
    async (localId: string): Promise<void> => {
      const payload = payloads.current.get(localId);
      if (payload === undefined) return;
      patch(localId, { state: 'reading' });
      const res = await client.importFile({ mime: payload.mime, contentBase64: payload.contentBase64 }, payload.requestId);
      if (!res.ok) return patch(localId, { state: 'failed', message: res.code === 'NOT_SET_UP' ? INVOICE_READER_NOT_SET_UP : `Could not read this file. ${describeFailure(res)}` });
      const sourceId = sourceIdFrom(res.data);
      if (sourceId === null) return patch(localId, { state: 'failed', message: 'The file was read, but no source id came back for the conversation.' });
      patch(localId, { state: 'ready', sourceId });
    },
    [client],
  );

  const addPayload = useCallback(
    (name: string, mime: string, contentBase64: string, previewUrl?: string): void => {
      const localId = nextLocalId();
      payloads.current.set(localId, { mime, contentBase64, requestId: crypto.randomUUID() });
      setItems((list) => [...list, { localId, name, mime, state: 'reading', ...(previewUrl !== undefined ? { previewUrl } : {}) }]);
      void upload(localId);
    },
    [upload],
  );

  const addFiles = useCallback(
    (files: readonly File[]): string | null => {
      let refused: string | null = null;
      for (const file of files) {
        if (!isAcceptedFile(file)) {
          refused = 'Only photos and PDFs can be attached.';
          continue;
        }
        if (file.size > MAX_ATTACHMENT_BYTES) {
          refused = 'This file is larger than 15 MB.';
          continue;
        }
        const previewUrl = file.type.startsWith('image/') && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : undefined;
        void readAsBase64(file).then(
          (b64) => addPayload(file.name || 'Attachment', file.type, b64, previewUrl),
          () => {
            refused = 'The file could not be read on this device.';
          },
        );
      }
      return refused;
    },
    [addPayload],
  );

  const remove = (localId: string): void => {
    payloads.current.delete(localId);
    setItems((list) => {
      const gone = list.find((a) => a.localId === localId);
      if (gone?.previewUrl !== undefined && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(gone.previewUrl);
      return list.filter((a) => a.localId !== localId);
    });
  };

  const clear = (): void => {
    payloads.current.clear();
    setItems([]);
  };

  return { items, addFiles, addPayload, remove, retry: (id: string) => void upload(id), clear };
}

export const Composer = forwardRef<ComposerHandle, ComposerProps>(function Composer(
  { transport, workspace, workspaces, onWorkspaceChange, disabledReason, running = false, onSend, onStop, autoFocus = false, className },
  ref,
) {
  const [text, setText] = useState('');
  const previewOn = workspace?.modelRoute === 'text_with_preview';
  const widthClass = useWidthClass();
  const [note, setNote] = useState<string | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const reasonId = useId();
  const captionId = useId();
  const attachments = useAttachments(transport);
  const camera = phoneCamera();
  const thread = useOptionalThreadContext();

  // A failed read gives way to typing: the case's Capture tab when the thread has a case, else
  // the field names in the message field. Either way the failed tile goes.
  const enterByHand = (localId: string): void => {
    attachments.remove(localId);
    if (thread !== null && thread.caseId !== null) {
      thread.openBoard('capture');
      return;
    }
    setText((current) => (current.trim().length > 0 ? `${current}\n${MANUAL_INVOICE_TEMPLATE}` : MANUAL_INVOICE_TEMPLATE));
    requestAnimationFrame(() => fieldRef.current?.focus());
  };

  useImperativeHandle(ref, () => ({
    fill: (value: string) => {
      setText(value);
      requestAnimationFrame(() => {
        autosize(fieldRef.current);
        fieldRef.current?.focus();
      });
    },
    attach: (files) => setNote(attachments.addFiles(files)),
    focus: () => fieldRef.current?.focus(),
    openFilePicker: () => fileRef.current?.click(),
  }));

  useEffect(() => {
    autosize(fieldRef.current);
  }, [text]);

  const reading = attachments.items.some((a) => a.state === 'reading');
  const ready = attachments.items.filter((a) => a.state === 'ready' && a.sourceId !== undefined);
  const empty = text.trim().length === 0 && ready.length === 0;
  const blocked = disabledReason ?? null;
  const reason = blocked ?? (reading ? 'Wait until the file is read.' : null);

  const send = async (): Promise<void> => {
    if (running || sending || blocked !== null || reading || empty) return;
    setSending(true);
    setNote(null);
    const shown = previewOn && text.trim().length > 0;
    const ok = await onSend({ text: text.trim(), attachments: ready.map((a) => ({ sourceId: a.sourceId as string, mime: a.mime })), ...(shown ? { previewShown: true as const } : {}) });
    setSending(false);
    if (ok) {
      setText('');
      attachments.clear();
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      void send();
      return;
    }
    if (event.key === 'Escape' && running && onStop !== undefined) {
      event.preventDefault();
      onStop();
    }
  };

  const takePhoto = (): void => {
    if (camera === null) return;
    void camera.capture().then(
      (shot) => attachments.addPayload('Photo', shot.mime, shot.contentBase64),
      () => setNote('The camera did not return a photo.'),
    );
  };

  const attachMenu: MenuEntry[] = [
    ...(camera !== null ? [{ label: 'Take a photo', icon: <CameraIcon aria-hidden="true" />, onSelect: takePhoto }] : []),
    { label: 'Choose a file', icon: <FileArrowUpIcon aria-hidden="true" />, onSelect: () => fileRef.current?.click() },
  ];

  const startVoice = (): void => {
    if (!speechConfigured()) {
      setNote('Voice is not set up on this device.');
      return;
    }
    setVoiceOpen(true);
  };

  const previewText = previewOn && text.trim().length > 0 ? previewLine(text.trim()) : null;
  const caption = workspace !== null ? `${workspace.name} · ${ROUTE_CAPTIONS[workspace.modelRoute] ?? 'Text stays on this device'}` : null;
  const canPickWorkspace = workspaces !== undefined && workspaces.length > 1 && onWorkspaceChange !== undefined;
  const describedBy = [reason !== null ? reasonId : null, caption !== null ? captionId : null].filter(Boolean).join(' ') || undefined;
  const fieldDisabled = blocked !== null;

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div
        className={cn(
          'rounded-card border border-line bg-card shadow-card',
          'transition-[border-color] duration-(--lo-dur-2) ease-out focus-within:border-line-strong',
          fieldDisabled && 'bg-raised',
        )}
        onDragOver={(e) => {
          if (Array.from(e.dataTransfer.types).includes('Files')) e.preventDefault();
        }}
        onDrop={(e) => {
          const files = filesFromTransfer(e.dataTransfer);
          if (files.length > 0) {
            e.preventDefault();
            setNote(attachments.addFiles(files));
          }
        }}
      >
        {canPickWorkspace && workspace !== null ? (
          <div className="px-3 pt-3">
            <DropdownMenu
              align="start"
              items={[]}
              radio={{ value: workspace.id, onValueChange: (id) => onWorkspaceChange?.(id), options: workspaces.map((w) => ({ value: w.id, label: w.name })) }}
              trigger={
                <button type="button" className="inline-flex h-9 items-center gap-1 rounded-pill border border-line px-3 text-small text-ink transition-colors duration-(--lo-dur-2) hover:bg-raised">
                  Workspace: {workspace.name}
                </button>
              }
            />
          </div>
        ) : null}
        <AttachmentTiles items={attachments.items} onRemove={attachments.remove} onRetry={attachments.retry} onManualEntry={enterByHand} />
        <div className="flex items-end gap-1 p-2">
          <DropdownMenu align="start" items={attachMenu} trigger={<IconButton label="Attach a photo or PDF" icon={<PaperclipIcon aria-hidden="true" />} disabled={fieldDisabled} />} />
          <label className="sr-only" htmlFor={`${reasonId}-field`}>
            {COMPOSER_LABEL}
          </label>
          <textarea
            id={`${reasonId}-field`}
            ref={fieldRef}
            rows={1}
            value={text}
            disabled={fieldDisabled}
            autoFocus={autoFocus}
            aria-describedby={describedBy}
            placeholder={widthClass === 'phone' ? COMPOSER_HINT_SHORT : COMPOSER_HINT}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            onPaste={(e) => {
              const files = filesFromTransfer(e.clipboardData);
              if (files.length > 0) {
                e.preventDefault();
                setNote(attachments.addFiles(files));
              }
            }}
            className="min-h-11 flex-1 resize-none self-center bg-transparent px-2 py-3 text-body text-ink outline-none disabled:cursor-not-allowed"
          />
          <IconButton label="Ask by voice" icon={<MicrophoneIcon aria-hidden="true" />} onClick={startVoice} disabled={fieldDisabled} />
          {running ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop the reply"
              className="flex size-11 shrink-0 items-center justify-center rounded-pill border border-primary-border bg-primary text-primary-ink transition-colors duration-(--lo-dur-2) hover:bg-primary-hover"
            >
              <StopIcon aria-hidden="true" weight="fill" className="size-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void send()}
              aria-label="Send"
              aria-disabled={empty || reason !== null || sending || undefined}
              className={cn(
                'flex size-11 shrink-0 items-center justify-center rounded-pill border border-primary-border bg-primary text-primary-ink',
                'transition-[background-color,opacity] duration-(--lo-dur-2) hover:bg-primary-hover',
                'aria-disabled:cursor-not-allowed aria-disabled:opacity-40',
              )}
            >
              <ArrowUpIcon aria-hidden="true" weight="bold" className="size-4.5" />
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPT_ATTR}
          multiple
          tabIndex={-1}
          aria-hidden="true"
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            if (files.length > 0) setNote(attachments.addFiles(files));
            e.target.value = '';
          }}
        />
      </div>
      <div className="flex flex-col gap-1 px-1 text-small">
        {reason !== null ? (
          <p id={reasonId} className="text-ink-2">
            {reason}
          </p>
        ) : null}
        {note !== null ? (
          <p role="status" className="text-ink-2">
            {note}
          </p>
        ) : null}
        {caption !== null ? (
          <p id={captionId} className="text-caption text-ink-3">
            {caption}
          </p>
        ) : null}
        {previewText !== null ? (
          <p data-testid="composer-preview" className="line-clamp-2 text-caption text-ink-2">
            {previewText}
          </p>
        ) : null}
      </div>
      <LazySheet open={voiceOpen} onOpenChange={setVoiceOpen} title="Ask about a document" description="One spoken question about your newest invoice. The answer cites where on the page it came from.">
        {voiceOpen ? (
          <Lazy fallback={<p className="text-body text-ink-2">Loading</p>}>
            <ComposerVoice transport={transport} />
          </Lazy>
        ) : null}
      </LazySheet>
    </div>
  );
});
