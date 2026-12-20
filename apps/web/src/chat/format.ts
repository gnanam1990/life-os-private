// Dates and times for the thread, written by code in the device time zone (the settings
// contract carries no time zone yet). Amounts never pass through here: they use <Amount>.

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

const valid = (iso: string): boolean => !Number.isNaN(Date.parse(iso));

/** "14:05" */
export function timeOfDay(iso: string, timeZone = deviceTimeZone()): string {
  if (!valid(iso)) return '';
  return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

/** "19 Dec 2026, 14:05" */
export function exactTime(iso: string, timeZone = deviceTimeZone()): string {
  if (!valid(iso)) return '';
  return new Intl.DateTimeFormat('en-GB', { timeZone, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

/** "Friday 19 December" */
export function longDate(iso: string, timeZone = deviceTimeZone()): string {
  if (!valid(iso)) return '';
  return new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso)).replace(',', '');
}

/** "19 Dec 2026" for a date-only value or an instant. */
export function shortDate(value: string, timeZone = deviceTimeZone()): string {
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00Z` : value;
  if (!valid(iso)) return value;
  return new Intl.DateTimeFormat('en-GB', { timeZone: /^\d{4}-\d{2}-\d{2}$/.test(value) ? 'UTC' : timeZone, day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
}

/**
 * A day the owner typed and the core stored as the end of that day in UTC ("valid until
 * 2027-01-15" is kept as 2027-01-15T23:59:59Z). Shown as the day typed, in any time zone.
 */
export function typedDay(value: string): string {
  const day = /^(\d{4}-\d{2}-\d{2})/.exec(value)?.[1];
  return shortDate(day ?? value);
}

/** "2 hours ago", "just now", "3 days ago" */
export function relativeTime(iso: string, nowMs = Date.now()): string {
  if (!valid(iso)) return '';
  const seconds = Math.max(0, Math.round((nowMs - Date.parse(iso)) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

/** "1.2 s" or "340 ms" for a step's elapsed time. */
export function elapsed(ms: number): string {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}
