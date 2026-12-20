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

/** The older copy path, for a page where the async clipboard is missing or not permitted. */
function copyWithSelection(text: string): boolean {
  if (typeof document.execCommand !== 'function') return false;
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

export async function deliverToOwnerApp(
  channel: HandoffChannel,
  message: HandoffMessageParts,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (channel === 'copy') {
    try {
      if (navigator.clipboard === undefined) throw new Error('no async clipboard');
      await navigator.clipboard.writeText(message.body);
      return { ok: true };
    } catch {
      return copyWithSelection(message.body) ? { ok: true } : { ok: false, error: 'this browser does not allow copying here. Select the text in the editor and copy it yourself' };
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
