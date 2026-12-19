import { useEffect, useState } from 'react';
import type { Transport } from '../../transport.js';
import type {
  DraftEndpointSetting,
  DraftPreview,
  TextDraftRoute,
} from '../../../../../packages/model/src/drafts/index.js';
import {
  approvePreview,
  completeHandoff,
  confirmMailHandoff,
  launchMailApp,
  showPreview,
  type DraftStatus,
  type DraftStudioControl,
} from './draft-actions.js';
import { HandoffControls, OwnerFields, PreviewPanel, SetupFields } from './draft-panels.js';

export interface DraftStudioProps {
  transport: Transport;
  caseId: string;
  endpoints: {
    hosted?: DraftEndpointSetting;
    local?: DraftEndpointSetting;
  };
  /** The same local profile id the transport sends as its actor. */
  approverId: string;
  initialSourceText?: string;
  initialRecipient?: string;
  initialSubject?: string;
  defaultRoute?: TextDraftRoute;
}

export function DraftStudio(props: DraftStudioProps) {
  const [purpose, setPurpose] = useState<'reply' | 'reminder' | 'notice'>('reply');
  const [route, setRoute] = useState<TextDraftRoute>(props.defaultRoute ?? 'text_with_preview');
  const [sourceText, setSourceText] = useState(props.initialSourceText ?? '');
  const [preview, setPreview] = useState<DraftPreview | null>(null);
  const [draftText, setDraftText] = useState('');
  const [recipient, setRecipient] = useState(props.initialRecipient ?? '');
  const [subject, setSubject] = useState(props.initialSubject ?? '');
  const [status, setStatus] = useState<DraftStatus>(null);
  const [busy, setBusy] = useState(false);
  const [mailPending, setMailPending] = useState(false);
  // A confirmation belongs to the exact draft that was opened; any edit voids it.
  useEffect(() => setMailPending(false), [draftText, recipient, subject]);

  const control: DraftStudioControl = {
    transport: props.transport,
    caseId: props.caseId,
    approverId: props.approverId,
    endpoints: props.endpoints,
    purpose,
    route,
    sourceText,
    recipient,
    subject,
    draftText,
    setPreview,
    setDraftText,
    setStatus,
    setBusy,
  };

  function editSource(value: string): void {
    setSourceText(value);
    setPreview(null);
  }

  return (
    <section
      aria-labelledby="drafts-heading"
      className="grid gap-5 rounded-2xl border border-black/10 bg-white p-5 shadow-sm"
    >
      <div className="grid gap-2">
        <h1 id="drafts-heading" className="text-2xl font-semibold tracking-tight">
          Drafts
        </h1>
        <p className="max-w-2xl text-sm text-neutral-600">
          Nothing is sent to a model until you approve a preview naming the endpoint and showing the exact
          text.
        </p>
      </div>
      <SetupFields
        purpose={purpose}
        route={route}
        sourceText={sourceText}
        localAvailable={props.endpoints.local !== undefined}
        busy={busy}
        setPurpose={setPurpose}
        setRoute={setRoute}
        editSource={editSource}
        showPreview={() => void showPreview(control)}
      />
      {preview !== null && (
        <PreviewPanel
          preview={preview}
          busy={busy}
          approve={() => void approvePreview(control, preview)}
          decline={() => {
            setPreview(null);
            setStatus({ kind: 'info', text: 'Preview declined. Nothing was sent.' });
          }}
        />
      )}
      <label className="grid gap-1 text-sm font-medium text-neutral-800">
        Draft editor
        <textarea
          className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-black/70"
          value={draftText}
          onChange={(event) => setDraftText(event.target.value)}
          rows={9}
        />
      </label>
      <OwnerFields
        recipient={recipient}
        subject={subject}
        setRecipient={setRecipient}
        setSubject={setSubject}
      />
      <HandoffControls
        disabled={draftText.trim() === '' || recipient.trim() === '' || subject.trim() === '' || busy}
        handoff={(channel) => {
          setMailPending(false);
          void completeHandoff(control, channel);
        }}
        openMailApp={() => void launchMailApp(control).then(setMailPending)}
        mailPending={mailPending && !busy}
        confirmMail={(opened) => {
          setMailPending(false);
          if (opened) void confirmMailHandoff(control);
          else setStatus({ kind: 'info', text: 'Nothing was recorded. The draft is still in the editor.' });
        }}
      />
      <p className="text-sm text-neutral-600">
        Hand-off never sends the draft inside Life OS. Your own app or file remains under your control.
      </p>
      {status !== null && (
        <p
          className={
            status.kind === 'error'
              ? 'text-sm font-medium text-red-700'
              : 'text-sm font-medium text-green-700'
          }
          role={status.kind === 'error' ? 'alert' : 'status'}
        >
          {status.text}
        </p>
      )}
    </section>
  );
}
