// Diagnosis, investigations, labs trend, treatment + O2, events, plan, disposition (SPEC §8.2).
import type { Fluid, Infusion, Treatment, Vitals } from '../../db/types';
import { formatDose, infusionDose, sortedRates } from '../calc/infusion';
import { ANALYTE_ORDER, ANALYTES } from '../labs/catalog';
import { formatLabValue } from '../labs/labs';
import { trimNumber } from '../format';
import { formatO2 } from '../monitor/format';
import { infusionTitle } from '../monitor/infusionText';
import { noteText } from '../record/notes';
import { dispositionLine } from '../record/record';
import { treatmentLine } from '../record/rx';
import { formatHHMM } from '../time';
import { signatureLine, type Ctx } from './context';
import { bold, escapeWa, line, plain, sample, strike } from './text';
import type { Block, Line } from './types';
import { timeOn } from './window';

const block = (title: string, rows: Line[]): Block | null =>
  rows.length ? { kind: 'lines', lines: [line(bold(title)), ...rows] } : null;
const byTime = <T extends { at: number; createdAt: number }>(rows: readonly T[]) =>
  [...rows].sort((a, b) => a.at - b.at || a.createdAt - b.createdAt);
/** HH:MM, with the date when it isn't the sheet's day. */
const hhmm = (c: Ctx, at: number) => timeOn(at, c.w.asOf);

export function diagnosisBlock(c: Ctx): Block | null {
  const rows = [...c.d.diagnoses]
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)
    .map((d, i): Line => {
      const n = `${i + 1}. `;
      const text = escapeWa(d.text.trim());
      switch (d.status) {
        case 'ruled out':
          return line(plain(n), strike(text), plain(' ruled out'));
        case 'final':
          return line(plain(`${n}${text}`));
        case 'provisional':
        case 'working':
          return line(plain(`${n}${text} (${d.status})`));
      }
    });
  return block('Diagnosis:', rows);
}

export function investigationsBlock(c: Ctx): Block | null {
  const { m } = c;
  const live = c.d.investigations;
  const done = live
    .filter((i) => i.status === 'resulted' && c.w.includes(i.statusAt))
    .sort((a, b) => a.statusAt - b.statusAt || a.createdAt - b.createdAt)
    .map((i) =>
      line(
        plain(
          `${m.done} ${escapeWa(i.name)} ${hhmm(c, i.statusAt)}: ${escapeWa(i.result ?? '')}` +
            (i.critical ? ` ${m.warn}` : ''),
        ),
      ),
    );
  const pending = live
    .filter((i) => i.status !== 'resulted')
    .sort((a, b) => a.statusAt - b.statusAt || a.createdAt - b.createdAt)
    .map((i) =>
      line(
        plain(
          i.status === 'ordered'
            ? `${m.pending} ${escapeWa(i.name)} — ordered ${hhmm(c, i.statusAt)}`
            : `${m.pending} ${escapeWa(i.name)} — awaiting result (since ${hhmm(c, i.statusAt)})`,
        ),
      ),
    );
  return block('Investigations:', [...done, ...pending]);
}

/** One line per analyte with 2+ values: `Lactate 4.8 → 2.9 (09:00–13:30)`. */
export function labsTrendBlock(c: Ctx): Block | null {
  const labs = byTime(c.d.labs.filter((l) => c.w.includes(l.at)));
  const rows: Line[] = [];
  for (const key of ANALYTE_ORDER) {
    const pts = labs.flatMap((l) => {
      const v = l.values[key];
      return v === undefined ? [] : [{ at: l.at, v }];
    });
    if (pts.length < 2) continue;
    const vals = sample(pts).map((p) => formatLabValue(key, p.v));
    const span = `${hhmm(c, pts[0]!.at)}–${hhmm(c, pts.at(-1)!.at)}`;
    rows.push(line(plain(`${ANALYTES[key].label} ${vals.join(' → ')} (${span})`)));
  }
  return block('Labs trend:', rows);
}

/** `Noradrenaline 8 mg/50 mL @ 6 mL/h (0.22 mcg/kg/min) — running` (without the time). */
export function infusionLine(inf: Infusion, c: Ctx): string {
  const rates = sortedRates(inf.rateLog);
  const first = rates[0];
  if (!first) return escapeWa(inf.label);
  const d = infusionDose(first.rateMlH, inf, c.weightKg);
  const dose = d?.kind === 'dose' ? ` (${formatDose(d.value, d.unit)})` : '';
  let s = `${escapeWa(infusionTitle(inf))} @ ${trimNumber(first.rateMlH)} mL/h${dose}`;
  for (const r of rates.slice(1)) {
    if (r.at > c.w.asOf) break;
    s += ` → ${trimNumber(r.rateMlH)} mL/h (${hhmm(c, r.at)})`;
  }
  return inf.stoppedAt !== undefined && inf.stoppedAt <= c.w.asOf
    ? `${s} → stopped ${hhmm(c, inf.stoppedAt)}`
    : `${s} — running`;
}

/** Manual IV / blood-product intake as a treatment line: `IV NS 500 mL`, `PRBC 350 mL`. */
function intakeLine(f: Fluid): string {
  const label = f.label?.trim() ? escapeWa(f.label.trim()) : '';
  const vol = `${trimNumber(f.volumeMl)} mL`;
  if (f.kind === 'Blood product') return [label || 'Blood product', vol].join(' ');
  return ['IV', label, vol].filter(Boolean).join(' ');
}

/** `RA → NRBM 15 L/min (09:00) → HFNC 40 L/min, FiO2 0.5 (11:00)` */
export function o2Text(vitals: readonly Vitals[], c: Ctx): string | null {
  let prev: string | null = null;
  const parts: string[] = [];
  for (const v of byTime(vitals)) {
    const o2 = formatO2(v.o2);
    if (!o2 || o2 === prev) continue;
    parts.push(prev === null ? o2 : `${o2} (${hhmm(c, v.at)})`);
    prev = o2;
  }
  return parts.length ? parts.join(' → ') : null;
}

export function treatmentBlock(c: Ctx): Block | null {
  type Item = { at: number; createdAt: number; text: string };
  const items: Item[] = [];
  const inRange = (t: Treatment) => c.w.includes(t.at);
  for (const t of c.d.treatments.filter(inRange))
    items.push({ at: t.at, createdAt: t.createdAt, text: escapeWa(treatmentLine(t)) });
  for (const inf of c.d.infusions) {
    const start = sortedRates(inf.rateLog)[0]?.at;
    if (start === undefined || start > c.w.asOf) continue;
    if (inf.stoppedAt !== undefined && inf.stoppedAt < c.w.from) continue;
    items.push({ at: start, createdAt: inf.createdAt, text: infusionLine(inf, c) });
  }
  for (const f of c.d.fluids) {
    if (f.dir !== 'in' || (f.kind !== 'IV' && f.kind !== 'Blood product')) continue;
    if (!c.w.includes(f.at)) continue;
    items.push({ at: f.at, createdAt: f.createdAt, text: intakeLine(f) });
  }
  const rows = byTime(items).map((i) => line(plain(`- ${hhmm(c, i.at)} ${i.text}`)));
  const out: Line[] = rows.length ? [line(bold('Treatment given:')), ...rows] : [];
  const o2 = o2Text(
    c.d.vitals.filter((v) => c.w.includes(v.at)),
    c,
  );
  if (o2) out.push(line(bold('O2:'), plain(` ${o2}`)));
  return out.length ? { kind: 'lines', lines: out } : null;
}

export function eventsBlock(c: Ctx): Block | null {
  if (!c.o.includeNotes) return null;
  const rows = byTime(c.d.notes.filter((n) => c.w.includes(n.at))).map((n) => {
    const text = noteText(n.kind, escapeWa(n.text.trim())).replace(/^⚠️ /, `${c.m.warn} `);
    return line(plain(`- ${hhmm(c, n.at)} ${text}`));
  });
  return block('Events:', rows);
}

export function planBlock(c: Ctx): Block | null {
  const ordered = [...c.d.planItems].sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  const pending = ordered
    .filter((p) => p.status === 'pending')
    .map((p) => line(plain(`${c.m.pending} ${escapeWa(p.text.trim())}`)));
  const done = ordered
    .filter((p) => p.status === 'done' && (p.doneAt === undefined || c.w.includes(p.doneAt)))
    .map((p) =>
      line(
        plain(
          `${c.m.done} ${escapeWa(p.text.trim())}` +
            (p.doneAt !== undefined ? ` (${hhmm(c, p.doneAt)})` : ''),
        ),
      ),
    );
  return block('Plan:', [...pending, ...done]);
}

export function dispositionBlock(c: Ctx): Block {
  const d = c.d.visit.disposition;
  const text =
    c.d.visit.status === 'closed' && d
      ? escapeWa(dispositionLine(d)).replace(/\d\d:\d\d$/, hhmm(c, d.at))
      : 'in ED';
  const out: Line[] = [line(bold('Disposition:'), plain(` ${text}`))];
  const sig = signatureLine(c.s, formatHHMM(c.o.now));
  if (sig) out.push(sig);
  return { kind: 'lines', lines: out };
}
