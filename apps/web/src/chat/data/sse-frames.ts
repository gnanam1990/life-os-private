/**
 * Portions copyright (c) 2025 Bytedance, Inc. and its affiliates.
 * From UI-TARS Desktop (https://github.com/bytedance/UI-TARS-desktop),
 * multimodal/tarko/agent-ui/src/common/services/apiService.ts (sendStreamingQuery), commit 3ac2cb8d.
 * Licensed under the Apache License 2.0; see third_party/ui-tars-desktop/LICENSE.
 * Modified by Life OS contributors, 2026: the frame splitter is a pure function over a text
 * buffer; it reads the `id:` and `event:` fields as well as `data:`, and never logs payloads.
 * SPDX-License-Identifier: Apache-2.0
 */

// One Server-Sent Events block: `id: <cursor>`, `event: thread`, `data: <one JSON line>`.
export interface SseBlock {
  id: string | null;
  event: string | null;
  data: string;
}

const BLOCK_END = /\r\n\r\n|\n\n|\r\r/;

/** Splits every complete block off the front of `buffer`; the incomplete tail is returned as `rest`. */
export function splitSseBlocks(buffer: string): { blocks: SseBlock[]; rest: string } {
  const blocks: SseBlock[] = [];
  let rest = buffer;
  let end: number;
  while ((end = rest.search(BLOCK_END)) !== -1) {
    const raw = rest.slice(0, end);
    const sepLength = rest.substring(end, end + 4) === '\r\n\r\n' ? 4 : 2;
    rest = rest.slice(end + sepLength);
    const block = parseBlock(raw);
    if (block !== null) blocks.push(block);
  }
  return { blocks, rest };
}

function parseBlock(raw: string): SseBlock | null {
  let id: string | null = null;
  let event: string | null = null;
  const data: string[] = [];
  for (const line of raw.split(/\r\n|\n|\r/)) {
    if (line.startsWith(':')) continue; // comment line, used as a keep-alive
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '');
    if (field === 'id') id = value;
    else if (field === 'event') event = value;
    else if (field === 'data') data.push(value);
  }
  if (data.length === 0) return null;
  return { id, event, data: data.join('\n') };
}
