import type { Transport } from '../../transport.js';
import {
  createDraftPreview,
  type DraftEndpointSetting,
  type DraftPreview,
  type TextDraftRoute,
} from '@lifeos/model/drafts';
import { deliverToOwnerApp } from './deliver.js';
import { requestDraft } from './draft-service.js';
import { recordDraftHandoff, type HandoffChannel } from './handoff.js';

export type DraftStatus = { kind: 'info' | 'error'; text: string } | null;

export interface DraftStudioControl {
  transport: Transport;
  caseId: string;
  approverId: string;
  endpoints: {
    hosted?: DraftEndpointSetting;
    local?: DraftEndpointSetting;
  };
  purpose: 'reply' | 'reminder' | 'notice' | 'quote_request';
  route: TextDraftRoute;
  sourceText: string;
  recipient: string;
  subject: string;
  draftText: string;
  setPreview: (preview: DraftPreview | null) => void;
  setDraftText: (text: string) => void;
  setStatus: (status: DraftStatus) => void;
  setBusy: (busy: boolean) => void;
}

export async function showPreview(control: DraftStudioControl): Promise<void> {
  control.setStatus(null);
  const result = await createDraftPreview({
    text: control.sourceText,
    route: control.route,
    endpoints: control.endpoints,
  });
  if (!result.ok) {
    control.setPreview(null);
    control.setStatus({
      kind: 'error',
      text:
        result.error === 'NOT_SET_UP'
          ? 'The selected model route is not set up.'
          : 'This route cannot carry text.',
    });
    return;
  }
  control.setPreview(result.value);
}

export async function approvePreview(control: DraftStudioControl, preview: DraftPreview): Promise<void> {
  control.setBusy(true);
  control.setStatus(null);
  // The approved preview's route travels with the request so the service drafts
  // on the endpoint the owner saw named, never a different one.
  const result = await requestDraft(control.transport, {
    caseId: control.caseId,
    purpose: control.purpose,
    route: preview.route,
    previewedText: preview.exactText,
    previewHash: preview.previewHash,
  });
  control.setBusy(false);
  if (!result.ok) {
    control.setStatus({
      kind: 'error',
      // A reason written as a sentence keeps its own full stop: never "draft.." (acceptance 0.1.0).
      text: `Drafting failed: ${result.error.replace(/[.\s]+$/, '')}. The editor remains available.`,
    });
    return;
  }
  control.setDraftText(result.text);
  control.setPreview(null);
  control.setStatus({ kind: 'info', text: 'Draft ready. Review it before any hand-off.' });
}

async function recordHandoff(
  control: DraftStudioControl,
  channel: HandoffChannel,
  deliverFirst: boolean,
): Promise<boolean> {
  control.setBusy(true);
  control.setStatus(null);
  let deliveryError: string | null = null;
  const recorded = await recordDraftHandoff(
    control.transport,
    {
      caseId: control.caseId,
      approverId: control.approverId,
      channel,
      recipient: control.recipient,
      subject: control.subject,
      draftText: control.draftText,
    },
    deliverFirst
      ? async () => {
          const delivered = await deliverToOwnerApp(channel, {
            recipient: control.recipient,
            subject: control.subject,
            body: control.draftText,
          });
          if (!delivered.ok) deliveryError = delivered.error;
          return delivered;
        }
      : undefined,
  );
  control.setBusy(false);
  if (!recorded.ok) {
    control.setStatus({
      kind: 'error',
      text:
        deliveryError ??
        `The draft reached the chosen hand-off format, but recording failed: ${recorded.error}`,
    });
    return false;
  }
  control.setStatus({ kind: 'info', text: 'Handed off, not sent. The case stays in Waiting.' });
  return true;
}

/**
 * Copy needs only the draft text. With a recipient and a subject it is recorded as a hand-off, as
 * before; without them the text is copied and nothing is recorded (M28 step 4: copy is a way out).
 */
export async function copyDraft(control: DraftStudioControl): Promise<void> {
  if (control.recipient.trim() !== '' && control.subject.trim() !== '') return completeHandoff(control, 'copy');
  control.setStatus(null);
  const copied = await deliverToOwnerApp('copy', { recipient: control.recipient, subject: control.subject, body: control.draftText });
  control.setStatus(
    copied.ok
      ? { kind: 'info', text: 'Copied. Nothing was sent or recorded. Add a recipient and a subject to record a hand-off.' }
      : { kind: 'error', text: `Not copied: ${copied.error}.` },
  );
}

/** Copy and .eml export: the browser reports whether they worked, so the hand-off is recorded at once. */
export async function completeHandoff(control: DraftStudioControl, channel: 'copy' | 'eml'): Promise<void> {
  await recordHandoff(control, channel, true);
}

/**
 * A mailto: link only asks the browser to open the owner's mail app; the page
 * cannot tell whether it opened or the owner dismissed the prompt. So the launch
 * records nothing, and the hand-off is recorded only when the owner confirms.
 */
export async function launchMailApp(control: DraftStudioControl): Promise<boolean> {
  control.setStatus(null);
  const launched = await deliverToOwnerApp('mailto', {
    recipient: control.recipient,
    subject: control.subject,
    body: control.draftText,
  });
  if (!launched.ok) {
    control.setStatus({ kind: 'error', text: `The mail app could not be opened: ${launched.error}` });
    return false;
  }
  control.setStatus({
    kind: 'info',
    text: 'Your mail app was asked to open. Nothing is recorded until you confirm the draft opened there.',
  });
  return true;
}

/** The owner confirmed the compose window opened with the draft. */
export async function confirmMailHandoff(control: DraftStudioControl): Promise<boolean> {
  return recordHandoff(control, 'mailto', false);
}
