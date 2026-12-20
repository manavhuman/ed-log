// Which part of the visit a sheet covers (SPEC §8.1 range). Pure.
import type { Ms, Visit } from '../../db/types';
import { DAY, formatDate, formatHHMM, isSameLocalDay } from '../time';
import type { SheetRange } from './types';

export interface SheetWindow {
  /** now, or the disposition time — every calculation stops here (SPEC §7.2). */
  capAt: Ms;
  /** The sheet's "now": capAt, or the end of the chosen day. */
  asOf: Ms;
  /** Start of the covered period (never before arrival). */
  from: Ms;
  /** Does a time-stamped entry belong in this sheet? */
  includes: (at: Ms) => boolean;
  /** `since arrival` · `19 Dec` · `last 24 h` */
  label: string;
  /** The date in the header. */
  headerDate: string;
}

function startOfLocalDay(at: Ms): Ms {
  const d = new Date(at);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function nextLocalDay(start: Ms): Ms {
  const d = new Date(start);
  d.setDate(d.getDate() + 1);
  return d.getTime();
}

export function capAtFor(visit: Visit, now: Ms): Ms {
  return visit.status === 'closed' && visit.disposition ? Math.min(visit.disposition.at, now) : now;
}

export function sheetWindow(visit: Visit, range: SheetRange, now: Ms): SheetWindow {
  const capAt = capAtFor(visit, now);
  switch (range.kind) {
    case 'visit':
      return {
        capAt,
        asOf: capAt,
        from: visit.arrivalAt,
        includes: () => true,
        label: 'since arrival',
        headerDate: formatDate(visit.arrivalAt),
      };
    case 'day': {
      const start = startOfLocalDay(range.day);
      const end = nextLocalDay(start);
      return {
        capAt,
        asOf: Math.min(capAt, end - 1),
        from: Math.max(start, visit.arrivalAt),
        includes: (at) => at >= start && at < end,
        label: formatDate(start).replace(/ \d{4}$/, ''),
        headerDate: formatDate(start),
      };
    }
    case 'last24':
      return {
        capAt,
        asOf: capAt,
        from: Math.max(capAt - DAY, visit.arrivalAt),
        includes: (at) => at > capAt - DAY && at <= capAt,
        label: 'last 24 h',
        headerDate: `${formatDate(capAt)} · last 24 h`,
      };
  }
}

/** The local days a visit spans, oldest first (the Sheet tab's day choices). */
export function visitDays(visit: Visit, now: Ms): Ms[] {
  const days: Ms[] = [];
  const end = capAtFor(visit, now);
  for (let d = startOfLocalDay(visit.arrivalAt); d <= end; d = nextLocalDay(d)) days.push(d);
  return days;
}

/** `14:05`, or `18 Dec 23:40` when `at` is on another day than `ref`. */
export function timeOn(at: Ms, ref: Ms): string {
  return isSameLocalDay(at, ref)
    ? formatHHMM(at)
    : `${formatDate(at).replace(/ \d{4}$/, '')} ${formatHHMM(at)}`;
}
