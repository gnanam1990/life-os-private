import { useId } from 'react';
import type { DraftPreview, TextDraftRoute } from '@lifeos/model/drafts';

const fieldLabel = 'grid gap-1 text-sm font-medium text-ink';
const inputClass =
  'w-full rounded-xl border border-line bg-card px-3 py-2 text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-ink/70';
const primaryButton =
  'rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-ink disabled:cursor-not-allowed disabled:opacity-40';
const secondaryButton =
  'rounded-full border border-line bg-secondary hover:bg-secondary-hover px-4 py-2 text-sm font-medium text-ink disabled:cursor-not-allowed disabled:opacity-40';

export function SetupFields(props: {
  purpose: 'reply' | 'reminder' | 'notice' | 'quote_request';
  route: TextDraftRoute;
  sourceText: string;
  localAvailable: boolean;
  busy: boolean;
  setPurpose: (purpose: 'reply' | 'reminder' | 'notice' | 'quote_request') => void;
  setRoute: (route: TextDraftRoute) => void;
  editSource: (text: string) => void;
  showPreview: () => void;
}) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={fieldLabel}>
          Purpose
          <select
            className={inputClass}
            value={props.purpose}
            onChange={(event) => props.setPurpose(event.target.value as 'reply' | 'reminder' | 'notice' | 'quote_request')}
          >
            <option value="reply">Reply</option>
            <option value="reminder">Reminder</option>
            <option value="notice">Notice</option>
            <option value="quote_request">Quote request</option>
          </select>
        </label>
        <label className={fieldLabel}>
          Model route
          <select
            className={inputClass}
            value={props.route}
            onChange={(event) => props.setRoute(event.target.value as TextDraftRoute)}
          >
            <option value="text_with_preview">Hosted model after preview</option>
            <option value="local" disabled={!props.localAvailable}>
              Local model
            </option>
          </select>
        </label>
      </div>
      <label className={fieldLabel}>
        Source text
        <textarea
          className={inputClass}
          value={props.sourceText}
          onChange={(event) => props.editSource(event.target.value)}
          rows={7}
        />
      </label>
      <div>
        <button
          className={primaryButton}
          type="button"
          disabled={props.sourceText.trim() === '' || props.busy}
          onClick={props.showPreview}
        >
          Preview request
        </button>
      </div>
    </div>
  );
}

export function PreviewPanel(props: {
  preview: DraftPreview;
  busy: boolean;
  /** Why Approve is off (the panic lock), shown beside it; null when it may be pressed. */
  lockedReason?: string | null;
  approve: () => void;
  decline: () => void;
}) {
  const reasonId = useId();
  const locked = props.lockedReason !== undefined && props.lockedReason !== null;
  return (
    <section
      aria-label="Model request preview"
      className="grid gap-3 rounded-2xl border border-line bg-muted p-4"
    >
      <h2 className="text-lg font-semibold">Preview before anything is sent</h2>
      <p className="text-sm text-ink-2" data-testid="draft-preview-endpoint">
        Endpoint: {props.preview.endpointName}
      </p>
      <p className="text-sm text-ink-2">
        Masked before sending: {props.preview.identityMaskCount} identity number(s),{' '}
        {props.preview.secretMaskCount} secret(s).
      </p>
      <pre
        className="whitespace-pre-wrap rounded-xl border border-line bg-card p-3 font-mono text-sm"
        data-testid="draft-preview-text"
      >
        {props.preview.exactText}
      </pre>
      <div className="flex flex-wrap items-center gap-2">
        <button
          className={primaryButton}
          type="button"
          disabled={props.busy || locked}
          aria-describedby={locked ? reasonId : undefined}
          onClick={props.approve}
        >
          Approve preview and draft
        </button>
        <button className={secondaryButton} type="button" disabled={props.busy} onClick={props.decline}>
          Decline preview
        </button>
        {locked ? (
          <p id={reasonId} className="m-0 text-sm font-medium text-ink">
            {props.lockedReason}
          </p>
        ) : null}
      </div>
    </section>
  );
}

export function OwnerFields(props: {
  recipient: string;
  subject: string;
  setRecipient: (recipient: string) => void;
  setSubject: (subject: string) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className={fieldLabel}>
        Recipient
        <input
          className={inputClass}
          value={props.recipient}
          onChange={(event) => props.setRecipient(event.target.value)}
        />
      </label>
      <label className={fieldLabel}>
        Subject
        <input
          className={inputClass}
          value={props.subject}
          onChange={(event) => props.setSubject(event.target.value)}
        />
      </label>
    </div>
  );
}

export function HandoffControls(props: {
  /** Copy needs only text in the editor. */
  copyDisabled: boolean;
  /** Mail app and .eml need a recipient and a subject as well. */
  disabled: boolean;
  copy: () => void;
  handoff: (channel: 'eml') => void;
  openMailApp: () => void;
  mailPending: boolean;
  confirmMail: (opened: boolean) => void;
}) {
  return (
    <div className="grid gap-3">
      <div aria-label="Hand-off choices" className="flex flex-wrap gap-2">
        <button
          className={secondaryButton}
          type="button"
          disabled={props.copyDisabled}
          onClick={props.copy}
        >
          Copy draft
        </button>
        <button className={secondaryButton} type="button" disabled={props.disabled} onClick={props.openMailApp}>
          Open mail app
        </button>
        <button
          className={secondaryButton}
          type="button"
          disabled={props.disabled}
          onClick={() => props.handoff('eml')}
        >
          Export .eml
        </button>
      </div>
      {props.mailPending && (
        <div role="group" aria-label="Confirm the mail app opened" className="flex flex-wrap items-center gap-2">
          <p className="text-sm text-ink">Did your mail app open with this draft?</p>
          <button className={primaryButton} type="button" onClick={() => props.confirmMail(true)}>
            Yes, record the hand-off
          </button>
          <button className={secondaryButton} type="button" onClick={() => props.confirmMail(false)}>
            No, it did not open
          </button>
        </div>
      )}
    </div>
  );
}
