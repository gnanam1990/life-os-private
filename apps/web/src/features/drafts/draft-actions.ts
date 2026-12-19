import type { Transport } from '../../transport.js';
import {
  createDraftPreview,
  type DraftEndpointSetting,
  type DraftPreview,
  type TextDraftRoute,
} from '../../../../../packages/model/src/drafts/index.js';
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
  purpose: 'reply' | 'reminder' | 'notice';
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
  const result = await requestDraft(control.transport, {
    purpose: control.purpose,
    previewedText: preview.exactText,
    previewHash: preview.previewHash,
  });
  control.setBusy(false);
  if (!result.ok) {
    control.setStatus({
      kind: 'error',
      text: `Drafting failed: ${result.error}. The editor remains available.`,
    });
    return;
  }
  control.setDraftText(result.text);
  control.setPreview(null);
  control.setStatus({ kind: 'info', text: 'Draft ready. Review it before any hand-off.' });
}

export async function completeHandoff(control: DraftStudioControl, channel: HandoffChannel): Promise<void> {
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
    async () => {
      const delivered = await deliverToOwnerApp(channel, {
        recipient: control.recipient,
        subject: control.subject,
        body: control.draftText,
      });
      if (!delivered.ok) deliveryError = delivered.error;
      return delivered;
    },
  );
  control.setBusy(false);
  if (!recorded.ok) {
    control.setStatus({
      kind: 'error',
      text:
        deliveryError ??
        `The draft reached the chosen hand-off format, but recording failed: ${recorded.error}`,
    });
    return;
  }
  control.setStatus({ kind: 'info', text: 'Handed off, not sent. The case stays in Waiting.' });
}
