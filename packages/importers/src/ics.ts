// .ics import: busy intervals only. Titles and attendees are dropped at parse
// time — they never reach storage, a prompt, a log or an export.

export interface BusyInterval {
  start: string;
  end: string;
}

export interface IcsResult {
  intervals: readonly BusyInterval[];
  timezone: string | null;
  malformed: readonly { lineNumber: number; raw: string; reason: string }[];
}

function parseIcsDate(value: string): string | null {
  const basic = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/.exec(value);
  if (basic === null) return null;
  const [, y, mo, d, h, mi, s] = basic;
  return `${y}-${mo}-${d}T${h}:${mi}:${s}.000Z`;
}

export function parseIcs(bytes: Uint8Array): IcsResult {
  // unfold continuation lines first
  const raw = new TextDecoder().decode(bytes).split(/\r?\n/);
  const lines: string[] = [];
  for (const line of raw) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] = (lines[lines.length - 1] as string) + line.slice(1);
    } else lines.push(line);
  }
  const intervals: BusyInterval[] = [];
  const malformed: { lineNumber: number; raw: string; reason: string }[] = [];
  let timezone: string | null = null;
  let start: string | null = null;
  let inEvent = false;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] as string;
    // TZID is read only from the lines that may carry it — never from a
    // SUMMARY or other free-text property.
    if (line.startsWith('TZID:') || line.startsWith('DTSTART') || line.startsWith('DTEND')) {
      const m = /TZID[=:]([^:;\r]+)/.exec(line);
      if (m !== null) timezone = (m[1] as string).trim();
    }
    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      start = null;
      continue;
    }
    if (line === 'END:VEVENT') {
      if (inEvent && start !== null) {
        // DTEND required for a busy interval; an event without one is reported.
        malformed.push({ lineNumber: i + 1, raw: 'VEVENT', reason: 'missing DTEND' });
      }
      inEvent = false;
      continue;
    }
    if (!inEvent) continue;
    if (line.startsWith('DTSTART')) {
      const value = line.slice(line.indexOf(':') + 1).trim();
      start = parseIcsDate(value);
      if (start === null) malformed.push({ lineNumber: i + 1, raw: line, reason: 'unparseable DTSTART' });
    } else if (line.startsWith('DTEND')) {
      const value = line.slice(line.indexOf(':') + 1).trim();
      const end = parseIcsDate(value);
      if (end === null) {
        malformed.push({ lineNumber: i + 1, raw: line, reason: 'unparseable DTEND' });
      } else if (start !== null) {
        intervals.push({ start, end });
        start = null;
      }
    }
    // SUMMARY and ATTENDEE are deliberately never read.
  }
  return { intervals, timezone, malformed };
}
