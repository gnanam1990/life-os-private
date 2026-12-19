import { buildEml, buildMailtoUri, type HandoffMessageParts } from './formats.js';
import type { HandoffChannel } from './handoff.js';

function downloadEml(message: HandoffMessageParts): { ok: true } | { ok: false; error: string } {
  if (typeof URL.createObjectURL !== 'function')
    return { ok: false, error: 'this browser cannot export files' };
  const blob = new Blob([buildEml(message)], { type: 'message/rfc822' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'life-os-draft.eml';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return { ok: true };
}

export async function deliverToOwnerApp(
  channel: HandoffChannel,
  message: HandoffMessageParts,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (channel === 'copy') {
    if (navigator.clipboard === undefined) return { ok: false, error: 'clipboard access is not available' };
    try {
      await navigator.clipboard.writeText(message.body);
      return { ok: true };
    } catch {
      return { ok: false, error: 'the draft could not be copied' };
    }
  }
  if (channel === 'mailto') {
    try {
      const anchor = document.createElement('a');
      anchor.href = buildMailtoUri(message);
      anchor.style.display = 'none';
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'the mail app link could not be prepared',
      };
    }
  }
  try {
    return downloadEml(message);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'the .eml file could not be prepared',
    };
  }
}
