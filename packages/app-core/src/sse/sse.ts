import { THREAD_SSE_EVENT_NAME, ThreadStreamFrameSchema, type ThreadStreamFrame } from '@lifeos/contracts';

// Server-Sent Events framing for thread streams (CHAT-UI 3.2): each frame is
//   id: <cursor>\nevent: thread\ndata: <one line of JSON>\n\n
// The parser is incremental: feed it text chunks as they arrive and it returns whole frames.
// The block splitting follows the SSE spec (blocks end at a blank line, CRLF, LF or CR), the
// same splitting UI-TARS Desktop's sendStreamingQuery does; here every frame is validated
// against the contract before it is handed on.

export function frameCursor(frame: ThreadStreamFrame): string {
  return frame.type === 'event' ? frame.event.cursor : frame.cursor;
}

export function encodeSseFrame(frame: ThreadStreamFrame): string {
  return `id: ${frameCursor(frame)}\nevent: ${THREAD_SSE_EVENT_NAME}\ndata: ${JSON.stringify(frame)}\n\n`;
}

export interface SseParser {
  push(chunk: string): ThreadStreamFrame[];
}

export function createSseParser(): SseParser {
  let buffer = '';
  return {
    push(chunk: string): ThreadStreamFrame[] {
      buffer += chunk;
      const frames: ThreadStreamFrame[] = [];
      for (;;) {
        const end = /\r\n\r\n|\n\n|\r\r/.exec(buffer);
        if (end === null) break;
        const block = buffer.slice(0, end.index);
        buffer = buffer.slice(end.index + end[0].length);
        let event = 'message';
        const data: string[] = [];
        for (const line of block.split(/\r\n|\n|\r/)) {
          if (line.startsWith(':')) continue; // comment
          const colon = line.indexOf(':');
          const field = colon < 0 ? line : line.slice(0, colon);
          const value = colon < 0 ? '' : line.slice(colon + 1).replace(/^ /, '');
          if (field === 'event') event = value;
          else if (field === 'data') data.push(value);
        }
        if (event !== THREAD_SSE_EVENT_NAME || data.length === 0) continue;
        try {
          const parsed = ThreadStreamFrameSchema.safeParse(JSON.parse(data.join('\n')));
          if (parsed.success) frames.push(parsed.data);
        } catch {
          // A frame that is not JSON is dropped; the client resumes from its cursor.
        }
      }
      return frames;
    },
  };
}
