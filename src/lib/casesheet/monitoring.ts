// Monitoring (trend or table), I/O, and the print hourly table (SPEC §8.2, §8.4, Appendix A2).
import type { Vitals } from '../../db/types';
import {
  fluidDayOutputWindow,
  fluidDayWindow,
  formatNet,
  hourWindow,
  ioTotals,
  rollingWindow,
  sixHourUrineFlag,
  uoMlKgH,
  urineFlagText,
  type TimeWindow,
} from '../calc/fluids';
import { news2 } from '../calc/news2';
import { formatFixed } from '../calc/units';
import { formatGcs, map } from '../calc/vitals';
import { formatBp, formatCbg, formatO2, formatTemp } from '../monitor/format';
import { formatDate, formatHHMM, HOUR, startOfHour } from '../time';
import type { Ctx } from './context';
import { bold, line, plain, sample } from './text';
import type { Block, Line, PrintTable } from './types';
import { timeOn } from './window';

const byTime = (rows: readonly Vitals[]) =>
  [...rows].sort((a, b) => a.at - b.at || a.createdAt - b.createdAt);

function setsInRange(c: Ctx): Vitals[] {
  return byTime(c.d.vitals.filter((v) => c.w.includes(v.at)));
}

/** `*Monitoring* (08:45–14:00, 7 sets):` */
function monitoringTitle(sets: Vitals[]): Line {
  const first = sets[0]!.at;
  const last = sets.at(-1)!.at;
  const n = sets.length === 1 ? '1 set' : `${sets.length} sets`;
  return line(bold('Monitoring'), plain(` (${timeOn(first, last)}–${timeOn(last, last)}, ${n}):`));
}

export function trendLines(c: Ctx, sets: Vitals[]): Line[] {
  const out: Line[] = [];
  const add = (label: string, values: string[], unit = '') => {
    if (values.length) out.push(line(plain(`${label} ${sample(values).join(' → ')}${unit}`)));
  };
  const pick = (f: (v: Vitals) => string | null) =>
    sets.flatMap((v) => {
      const s = f(v);
      return s === null ? [] : [s];
    });
  add(
    'HR',
    pick((v) => (v.hr === undefined ? null : String(v.hr))),
  );
  add(
    'BP',
    pick((v) => (v.sbp !== undefined && v.dbp !== undefined ? `${v.sbp}/${v.dbp}` : null)),
  );
  add(
    'MAP',
    pick((v) => {
      const m = map(v.sbp, v.dbp);
      return m === null ? null : formatFixed(m, 0);
    }),
  );
  add(
    'RR',
    pick((v) => (v.rr === undefined ? null : String(v.rr))),
  );
  add(
    'SpO2',
    pick((v) => (v.spo2 === undefined ? null : String(v.spo2))),
    ' %',
  );
  add(
    'T',
    pick((v) => (v.tempC === undefined ? null : formatTemp(v.tempC, c.s.tempUnit, false))),
    ` °${c.s.tempUnit}`,
  );
  add(
    'CBG',
    pick((v) => formatCbg(v.cbg, c.s.glucoseUnit)),
    ` ${c.s.glucoseUnit}`,
  );
  if (c.s.news2Enabled) {
    add(
      'NEWS2',
      pick((v) => {
        const r = news2(v, c.news2);
        return r.kind === 'score' ? String(r.total) : null;
      }),
    );
  }
  return out;
}

const padL = (s: string, n: number) => s.padStart(n);
const padR = (s: string, n: number) => s.padEnd(n);

/**
 * Table style (Appendix A2): one row per hour bucket — the last set in it plus the bucket's
 * urine; oldest first; `-` = not logged. 29 characters wide for 3-digit values.
 */
export function tableRows(c: Ctx, sets: Vitals[]): string[] {
  const buckets = new Map<number, Vitals | null>();
  for (const v of sets) buckets.set(startOfHour(v.at), v);
  for (const f of c.d.fluids)
    if (f.dir === 'out' && f.kind === 'Urine' && c.w.includes(f.at) && f.at <= c.w.asOf) {
      const b = startOfHour(f.at);
      if (!buckets.has(b)) buckets.set(b, null);
    }
  const rows = [
    `${padR('Time', 5)} ${padL('HR', 3)} ${padR('BP', 7)} ${padL('RR', 2)} ${padL('SpO2', 4)} ${padL('UO', 3)}`,
  ];
  for (const b of [...buckets.keys()].sort((x, y) => x - y)) {
    const v = buckets.get(b) ?? null;
    const urine = ioTotals(c.io, hourWindow(b)).urineMl;
    const bp =
      v && (v.sbp !== undefined || v.dbp !== undefined) ? formatBp(v.sbp, v.dbp, false)! : '-';
    rows.push(
      [
        padR(formatHHMM(v ? v.at : b), 5),
        padL(v?.hr !== undefined ? String(v.hr) : '-', 3),
        padR(bp, 7),
        padL(v?.rr !== undefined ? String(v.rr) : '-', 2),
        padL(v?.spo2 !== undefined ? String(v.spo2) : '-', 4),
        padL(urine === null ? '-' : formatFixed(urine, 0), 3),
      ].join(' '),
    );
  }
  return rows;
}

export function monitoringBlock(c: Ctx): Block | null {
  const sets = setsInRange(c);
  if (!sets.length) return null;
  const title = monitoringTitle(sets);
  if (c.o.monitoringStyle === 'table') return { kind: 'mono', title, rows: tableRows(c, sets) };
  return { kind: 'lines', lines: [title, ...trendLines(c, sets)] };
}

/** `60 mL (0.83 mL/kg/h)` · `60 mL` (no weight) · `no UO logged` */
function uoText(urineMl: number | null, weightKg: number | null, hours: number): string {
  if (urineMl === null) return 'no UO logged';
  const r = uoMlKgH(urineMl, weightKg, hours);
  return r === null
    ? `${formatFixed(urineMl, 0)} mL`
    : `${formatFixed(urineMl, 0)} mL (${formatFixed(r, 2)} mL/kg/h)`;
}

/** The I/O window for the sheet's range, and its length in hours. */
function ioWindow(c: Ctx): { w: TimeWindow; hours: number } {
  const { visit } = c.d;
  switch (c.o.range.kind) {
    case 'visit':
      return {
        w: { from: visit.arrivalAt, to: c.w.asOf, bounds: '[]' },
        hours: (c.w.asOf - visit.arrivalAt) / HOUR,
      };
    case 'last24': {
      const w = rollingWindow(c.w.asOf, 24, visit.arrivalAt);
      return { w, hours: (c.w.asOf - w.from) / HOUR };
    }
    case 'day':
      return {
        w: { from: c.w.from, to: c.w.asOf, bounds: '[]' },
        hours: (c.w.asOf - c.w.from) / HOUR,
      };
  }
}

const ml = (n: number | null) => (n === null ? '–' : formatFixed(n, 0));

export function ioBlock(c: Ctx): Block | null {
  const { visit } = c.d;
  const { w, hours } = ioWindow(c);
  const t = ioTotals(c.io, w);
  if (t.inMl === null && t.outMl === null) return null;
  const label = c.w.label;
  const out: Line[] = [
    line(
      bold(`I/O ${label}:`),
      plain(
        ` In ${ml(t.inMl)} · Out ${ml(t.outMl)} · Net ${t.netMl === null ? '–' : formatNet(t.netMl)} mL`,
      ),
    ),
  ];
  const w1 = rollingWindow(c.w.asOf, 1, visit.arrivalAt);
  const h1 = (c.w.asOf - w1.from) / HOUR;
  out.push(line(plain(`UO last 1 h: ${uoText(ioTotals(c.io, w1).urineMl, c.weightKg, h1)}`)));
  if (t.urineMl === null) out.push(line(plain(`UO ${label}: no UO logged`)));
  else {
    const r = uoMlKgH(t.urineMl, c.weightKg, hours);
    const rate = r === null ? '' : ` (${formatFixed(r, 2)} mL/kg/h)`;
    out.push(
      line(
        plain(`UO ${label}: ${formatFixed(t.urineMl, 0)} mL in ${formatFixed(hours, 1)} h${rate}`),
      ),
    );
  }
  const flag = sixHourUrineFlag(c.io, visit.arrivalAt, c.weightKg);
  if (flag) out.push(line(plain(`${c.m.warn} ${urineFlagText(flag)}`)));
  // More than one fluid day in a whole-visit sheet: a line per day (SPEC §8.2).
  if (c.o.range.kind === 'visit') {
    const days: TimeWindow[] = [];
    for (let d = fluidDayWindow(visit.arrivalAt, c.s.fluidDayStart); d.from <= c.w.asOf;) {
      days.push(d);
      d = fluidDayWindow(d.to, c.s.fluidDayStart);
    }
    if (days.length > 1)
      for (const d of days) {
        const x = ioTotals(c.io, d, fluidDayOutputWindow(d));
        const net = x.netMl === null ? '–' : formatNet(x.netMl);
        out.push(
          line(
            plain(
              `Fluid day ${formatDate(d.from).replace(/ \d{4}$/, '')} (from ${c.s.fluidDayStart}): In ${ml(x.inMl)} · Out ${ml(x.outMl)} · Net ${net} mL`,
            ),
          ),
        );
      }
  }
  return { kind: 'lines', lines: out };
}

/** Every vitals set in the range, oldest first, with the hour's urine (print, SPEC §8.4). */
export function printTable(c: Ctx): PrintTable | undefined {
  const sets = setsInRange(c);
  if (!sets.length) return undefined;
  const head = [
    'Time',
    'HR',
    'BP',
    'MAP',
    'RR',
    'SpO2',
    'O2',
    `T °${c.s.tempUnit}`,
    'CBG',
    'GCS',
    'NEWS2',
    'UO (h)',
  ];
  const shownUrine = new Set<number>();
  const rows = sets.map((v) => {
    const m = map(v.sbp, v.dbp);
    const r = news2(v, c.news2);
    const b = startOfHour(v.at);
    // The hour's urine prints once, on the hour's last set.
    const lastInHour = sets.filter((x) => startOfHour(x.at) === b).at(-1) === v;
    let uo = '';
    if (lastInHour && !shownUrine.has(b)) {
      shownUrine.add(b);
      const u = ioTotals(c.io, hourWindow(b)).urineMl;
      uo = u === null ? '' : formatFixed(u, 0);
    }
    return [
      timeOn(v.at, c.w.asOf),
      v.hr === undefined ? '' : String(v.hr),
      formatBp(v.sbp, v.dbp, false) ?? '',
      m === null ? '' : formatFixed(m, 0),
      v.rr === undefined ? '' : String(v.rr),
      v.spo2 === undefined ? '' : String(v.spo2),
      formatO2(v.o2) ?? '',
      v.tempC === undefined ? '' : formatTemp(v.tempC, c.s.tempUnit, false),
      formatCbg(v.cbg, c.s.glucoseUnit) ?? '',
      formatGcs(v.gcs) ?? v.acvpu ?? '',
      c.s.news2Enabled && r.kind === 'score' ? String(r.total) : '',
      uo,
    ];
  });
  return { head, rows };
}
