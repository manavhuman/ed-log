// Our own formatters. Never use Intl for anything that ends up in the case sheet:
// its output differs between browsers. All functions take epoch ms and use local time.

export type Ms = number;

export const MINUTE: Ms = 60_000;
export const HOUR: Ms = 60 * MINUTE;
export const DAY: Ms = 24 * HOUR;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad2 = (n: number): string => (n < 10 ? `0${n}` : String(n));

/** `14:05` — 24-hour local time. */
export function formatHHMM(at: Ms): string {
  const d = new Date(at);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** `19 Dec 2026` — local date. */
export function formatDate(at: Ms): string {
  const d = new Date(at);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** `19 Dec 2026, 14:05` */
export function formatDateTime(at: Ms): string {
  return `${formatDate(at)}, ${formatHHMM(at)}`;
}

/**
 * Elapsed time, floored to whole minutes: `45m`, `5h 20m`, `3h 05m`, `1d 3h` (24 h or more).
 * Returns null for a negative span (end before start).
 */
export function formatDuration(spanMs: Ms): string | null {
  if (!Number.isFinite(spanMs) || spanMs < 0) return null;
  const totalMin = Math.floor(spanMs / MINUTE);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${pad2(mins)}m`;
  return `${mins}m`;
}

/** Start of the local clock hour containing `at`. */
export function startOfHour(at: Ms): Ms {
  const d = new Date(at);
  d.setMinutes(0, 0, 0);
  return d.getTime();
}

/** Local time on the same calendar day as `at`, at hh:mm. */
export function atLocalTime(at: Ms, hh: number, mm: number): Ms {
  const d = new Date(at);
  d.setHours(hh, mm, 0, 0);
  return d.getTime();
}

/** Same local calendar day? */
export function isSameLocalDay(a: Ms, b: Ms): boolean {
  const x = new Date(a);
  const y = new Date(b);
  return (
    x.getFullYear() === y.getFullYear() &&
    x.getMonth() === y.getMonth() &&
    x.getDate() === y.getDate()
  );
}

/** Value for <input type="datetime-local">: `2026-12-19T14:05` (local). */
export function toDateTimeLocalValue(at: Ms): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${formatHHMM(at)}`;
}

/** Parses `YYYY-MM-DDTHH:MM` as local time; null if malformed. */
export function fromDateTimeLocalValue(value: string): Ms | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number) as [number, number, number, number, number, number];
  const at = new Date(y, mo - 1, d, h, mi, 0, 0);
  return Number.isNaN(at.getTime()) ? null : at.getTime();
}
