/**
 * Portions copyright (c) 2025 Bytedance, Inc. and its affiliates.
 * From UI-TARS Desktop (https://github.com/bytedance/UI-TARS-desktop),
 * multimodal/tarko/agent-ui/src/common/utils/clipboard.ts, commit 3ac2cb8d. Licensed under the Apache License 2.0;
 * see third_party/ui-tars-desktop/LICENSE.
 * Modified by Life OS contributors, 2026: no custom clipboard protocol; returns image and PDF files plus base64 reading; text paste left to the browser.
 * SPDX-License-Identifier: Apache-2.0
 */

/** Files the composer accepts: invoice photos and PDFs. */
export const ACCEPTED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'] as const;
export const ACCEPT_ATTR = ACCEPTED_MIME.join(',');
export const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024;

export function isAcceptedFile(file: { type: string }): boolean {
  return (ACCEPTED_MIME as readonly string[]).includes(file.type);
}

/** Image and PDF files from a paste or drop, in order. Text is left for the field to handle. */
export function filesFromTransfer(data: DataTransfer | null): File[] {
  if (data === null) return [];
  const files: File[] = [];
  const items = data.items;
  if (items !== undefined && items !== null && items.length > 0) {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item === undefined || item.kind !== 'file') continue;
      const file = item.getAsFile();
      if (file !== null && isAcceptedFile(file)) files.push(file);
    }
    return files;
  }
  for (let i = 0; i < data.files.length; i++) {
    const file = data.files[i];
    if (file !== undefined && isAcceptedFile(file)) files.push(file);
  }
  return files;
}

/** Reads a file to bare base64 (no data: prefix) for POST /v1/imports. */
export function readAsBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = String(e.target?.result ?? '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('The file could not be read.'));
    reader.readAsDataURL(file);
  });
}
