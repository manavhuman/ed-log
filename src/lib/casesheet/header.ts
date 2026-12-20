// Header, Wt/Ht, history and O/E blocks (SPEC §8.2). Pure.
import type { PiccleSign, Vitals } from '../../db/types';
import { latestAnthro } from '../calc/anthropometry';
import { news2 } from '../calc/news2';
import { formatFixed } from '../calc/units';
import { formatGcs, map } from '../calc/vitals';
import { anthroDerived, formatAnthro } from '../format';
import { formatBp, formatCbg, formatO2, formatTemp } from '../monitor/format';
import { formatDuration, formatHHMM } from '../time';
import { patientLine, triageSpans, type Ctx } from './context';
import { bold, escapeWa, line, plain } from './text';
import type { Block, Line } from './types';
import { timeOn } from './window';

const lines = (ls: Line[]): Block | null => (ls.length ? { kind: 'lines', lines: ls } : null);

export function headerBlock(c: Ctx): Block {
  const { visit } = c.d;
  const out: Line[] = [line(bold('ED CASE SHEET'), plain(` · ${c.w.headerDate}`))];
  if (c.s.hospitalLine.trim()) out.push(line(plain(escapeWa(c.s.hospitalLine.trim()))));
  out.push(patientLine(c));

  const mode = visit.arrivalMode
    ? visit.arrivalMode === 'Referred' && visit.referredFrom?.trim()
      ? ` (Referred from ${escapeWa(visit.referredFrom.trim())})`
      : ` (${visit.arrivalMode})`
    : '';
  const parts: Line = [plain(`Arrived ${timeOn(visit.arrivalAt, c.w.asOf)}${mode}`)];
  const triage = triageSpans(c);
  if (triage.length) parts.push(plain(' · '), ...triage);
  if (visit.seenAt !== undefined)
    parts.push(plain(` · Seen ${timeOn(visit.seenAt, visit.arrivalAt)}`));
  out.push(parts);

  const closed = visit.status === 'closed' && visit.disposition;
  const span = formatDuration((closed ? visit.disposition!.at : c.o.now) - visit.arrivalAt);
  if (span) out.push(line(plain(closed ? `ED stay: ${span}` : `In ED: ${span}`)));
  return { kind: 'lines', lines: out };
}

export function wtHtBlock(c: Ctx): Block | null {
  const rows = c.d.anthro.filter((a) => a.at <= c.w.asOf);
  const w = latestAnthro(rows, 'weight');
  const h = latestAnthro(rows, 'height');
  if (!w && !h) return null;
  const out: Line[] = [
    line(
      bold('Wt/Ht:'),
      plain(` ${[w, h].flatMap((a) => (a ? [formatAnthro(a)] : [])).join(' · ')}`),
    ),
  ];
  const derived = anthroDerived(w?.value, h?.value, c.d.patient.sex, c.d.visit.age);
  if (derived.length) out.push(line(plain(derived.join(' · '))));
  return lines(out);
}

export function historyBlock(c: Ctx): Block {
  const { visit, patient } = c.d;
  const out: Line[] = [];
  const field = (label: string, text: string | undefined) => {
    if (text?.trim()) out.push(line(bold(label), plain(` ${escapeWa(text.trim())}`)));
  };
  const co = visit.complaints
    .filter((x) => x.text.trim())
    .map((x) => (x.duration?.trim() ? `${x.text.trim()} × ${x.duration.trim()}` : x.text.trim()));
  field('C/O:', co.join(', '));
  field('K/C/O:', patient.comorbidities.join(', '));
  const a = patient.allergies;
  const allergy =
    a.status === 'nkda'
      ? 'NKDA'
      : a.status === 'known'
        ? a.text?.trim() || 'known (not specified)'
        : 'not recorded';
  out.push(line(bold('Allergies:'), plain(` ${escapeWa(allergy.trim())}`)));
  if (c.o.includeAssessment) {
    field('HOPI:', visit.hopi);
    field('Past Hx:', visit.pastHistory);
    field('Drug Hx:', visit.drugHistory);
    field('Personal Hx:', visit.personalHistory);
  }
  return { kind: 'lines', lines: out };
}

const PICCLE_LABEL: Record<PiccleSign, string> = {
  pallor: 'pallor',
  icterus: 'icterus',
  cyanosis: 'cyanosis',
  clubbing: 'clubbing',
  lymphadenopathy: 'LAP',
  oedema: 'oedema',
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** `No pallor, icterus, …` · `Pallor +, icterus +; no cyanosis, …` · null (none examined). */
export function piccleText(p: Record<PiccleSign, string>): string | null {
  const signs = Object.keys(PICCLE_LABEL) as PiccleSign[];
  const present = signs.filter((s) => p[s] === 'present').map((s) => `${PICCLE_LABEL[s]} +`);
  const absent = signs.filter((s) => p[s] === 'absent').map((s) => PICCLE_LABEL[s]);
  if (present.length && absent.length) return `${cap(present.join(', '))}; no ${absent.join(', ')}`;
  if (present.length) return cap(present.join(', '));
  if (absent.length) return `No ${absent.join(', ')}`;
  return null;
}

/** The two O/E vitals lines for the first set. */
export function oeVitals(v: Vitals, c: Ctx): [string, string] {
  const a: string[] = [];
  if (v.hr !== undefined) a.push(`HR ${v.hr}`);
  const bp = formatBp(v.sbp, v.dbp, false);
  if (bp) {
    const m = map(v.sbp, v.dbp);
    a.push(m !== null ? `BP ${bp} (MAP ${formatFixed(m, 0)})` : `BP ${bp}`);
  }
  if (v.rr !== undefined) a.push(`RR ${v.rr}`);
  const b: string[] = [];
  const o2 = formatO2(v.o2);
  if (v.spo2 !== undefined) b.push(`SpO2 ${v.spo2}%${o2 ? ` ${o2}` : ''}`);
  else if (o2) b.push(o2);
  if (v.tempC !== undefined) b.push(`T ${formatTemp(v.tempC, c.s.tempUnit)}`);
  const cbg = formatCbg(v.cbg, c.s.glucoseUnit);
  if (cbg)
    b.push(
      `CBG ${cbg}${c.s.glucoseUnit === 'mmol/L' && typeof v.cbg === 'number' ? ' mmol/L' : ''}`,
    );
  const g = formatGcs(v.gcs);
  if (g) b.push(`GCS ${g}`);
  if (v.acvpu && v.acvpu !== 'A') b.push(`ACVPU ${v.acvpu}`);
  return [a.join(' · '), b.join(' · ')];
}

export function oeBlock(c: Ctx): Block | null {
  const { visit } = c.d;
  const first = [...c.d.vitals].sort((x, y) => x.at - y.at || x.createdAt - y.createdAt)[0];
  const out: Line[] = [];
  if (first) {
    const [a, b] = oeVitals(first, c);
    const label = bold(`O/E (${formatHHMM(first.at)}):`);
    if (a) {
      out.push(line(label, plain(` ${a}`)));
      if (b) out.push(line(plain(b)));
    } else out.push(line(label, plain(b ? ` ${b}` : '')));
  }
  if (c.o.includeAssessment) {
    const ex = visit.exam;
    const gp = [ex.gc ? `GC ${ex.gc.toLowerCase()}` : null, piccleText(ex.piccle)].filter(Boolean);
    if (gp.length) out.push(line(plain(gp.join(' · '))));
    const sys: [string, string | undefined][] = [
      ['CVS', ex.cvs],
      ['RS', ex.rs],
      ['P/A', ex.pa],
      ['CNS', ex.cns],
      ['Local', ex.local],
    ];
    for (const [k, t] of sys) if (t?.trim()) out.push(line(plain(`- ${k}: ${escapeWa(t.trim())}`)));
  }
  if (first && c.s.news2Enabled) {
    const r = news2(first, c.news2);
    if (r.kind === 'score')
      out.push(line(plain(`NEWS2 ${r.total} (${r.band})${r.fromGcs ? ' (from GCS)' : ''}`)));
  }
  if (!out.length) return null;
  if (!first) out.unshift(line(bold('O/E:')));
  return { kind: 'lines', lines: out };
}
