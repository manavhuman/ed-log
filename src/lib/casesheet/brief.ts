// Brief (one patient) and shift handover (all active) — SPEC §8.3, Appendix B. Pure.
import type { AiimsTriage, EsiTriage, Infusion } from '../../db/types';
import {
  formatNet,
  ioTotals,
  rollingWindow,
  sinceArrivalWindow,
  sixHourUrineFlag,
  uoMlKgH,
  urineFlagText,
} from '../calc/fluids';
import { displayNews2 } from '../calc/news2';
import { formatDose, infusionDose, rateAt } from '../calc/infusion';
import { formatFixed } from '../calc/units';
import { trimNumber, triageLabel, triageRank } from '../format';
import { formatBp, news2BadgeLabel } from '../monitor/format';
import { formatDate, formatDuration, formatHHMM } from '../time';
import { ageSexText, idParts, makeCtx, patientLine, signatureLine, type Ctx } from './context';
import { bold, escapeWa, line, plain } from './text';
import { timeOn } from './window';
import type {
  Block,
  CaseSheetData,
  CaseSheetModel,
  CaseSheetOptions,
  Line,
  SheetSettings,
  Span,
} from './types';

/** `Noradrenaline 0.22 mcg/kg/min` · `RL 150 mL/h` for infusions running at `at`. */
export function runningText(infusions: readonly Infusion[], at: number, weightKg: number | null) {
  return infusions.flatMap((inf) => {
    const rate = rateAt(inf, at);
    if (rate === null) return [];
    const d = infusionDose(rate, inf, weightKg);
    return [
      d?.kind === 'dose'
        ? `${escapeWa(inf.label)} ${formatDose(d.value, d.unit)}`
        : `${escapeWa(inf.label)} ${trimNumber(rate)} mL/h`,
    ];
  });
}

/** The brief's lines after the patient line; labels bold (brief) or plain (handover). */
export function briefBody(c: Ctx, boldLabels: boolean): Line[] {
  const lab = (t: string): Span => (boldLabels ? bold(t) : plain(t));
  const out: Line[] = [];
  const { visit } = c.d;
  const asOf = c.w.asOf;

  const dx = [...c.d.diagnoses]
    .filter((d) => d.status !== 'ruled out')
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)
    .map((d) => escapeWa(d.text.trim()));
  if (dx.length) out.push(line(lab('Dx:'), plain(` ${dx.join(' · ')}`)));

  const sets = [...c.d.vitals]
    .filter((v) => v.at <= asOf)
    .sort((a, b) => a.at - b.at || a.createdAt - b.createdAt);
  const latest = sets.at(-1);
  if (latest) {
    const parts: string[] = [];
    if (latest.hr !== undefined) parts.push(`HR ${latest.hr}`);
    const bp = formatBp(latest.sbp, latest.dbp);
    if (bp) parts.push(`BP ${bp}`);
    if (latest.rr !== undefined) parts.push(`RR ${latest.rr}`);
    if (latest.spo2 !== undefined)
      parts.push(`SpO2 ${latest.spo2}%${latest.o2 ? ` (${latest.o2.device})` : ''}`);
    if (c.s.news2Enabled) {
      const shown = displayNews2(sets, c.news2);
      if (shown && shown.result.kind !== 'incomplete')
        parts.push(news2BadgeLabel(shown.result, shown.at, shown.isLatest));
    }
    out.push(line(lab(`Now ${timeOn(latest.at, c.o.now)}:`), plain(` ${parts.join(' · ')}`)));
  }

  const running = runningText(c.d.infusions, asOf, c.weightKg);
  if (running.length) out.push(line(lab('Running:'), plain(` ${running.join(', ')}`)));

  const since = ioTotals(c.io, sinceArrivalWindow(visit.arrivalAt, asOf));
  const w1 = rollingWindow(asOf, 1, visit.arrivalAt);
  const urine1 = ioTotals(c.io, w1).urineMl;
  const io: string[] = [];
  if (since.netMl !== null) io.push(`Net ${formatNet(since.netMl)} mL since arrival`);
  if (urine1 === null) io.push('No UO logged in last 1 h');
  else {
    const r = uoMlKgH(urine1, c.weightKg, (asOf - w1.from) / 3_600_000);
    io.push(
      r === null
        ? `UO ${formatFixed(urine1, 0)} mL (last 1 h)`
        : `UO ${formatFixed(r, 2)} mL/kg/h (last 1 h)`,
    );
  }
  const flag = sixHourUrineFlag(c.io, visit.arrivalAt, c.weightKg);
  if (flag) io.push(`${c.m.warn} ${urineFlagText(flag)}`);
  if (since.netMl !== null || urine1 !== null || flag)
    out.push(line(lab('I/O:'), plain(` ${io.join(' · ')}`)));

  const awaiting = c.d.investigations
    .filter((i) => i.status !== 'resulted')
    .sort((a, b) => a.statusAt - b.statusAt || a.createdAt - b.createdAt)
    .map((i) => escapeWa(i.name));
  if (awaiting.length) out.push(line(lab('Awaiting:'), plain(` ${awaiting.join(', ')}`)));

  const plan = c.d.planItems
    .filter((p) => p.status === 'pending')
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)
    .map((p) => escapeWa(p.text.trim()));
  if (plan.length) out.push(line(lab('Plan:'), plain(` ${plan.join(' · ')}`)));
  return out;
}

function stayText(c: Ctx): string {
  const { visit } = c.d;
  const closed = visit.status === 'closed' && visit.disposition;
  const span = formatDuration((closed ? visit.disposition!.at : c.o.now) - visit.arrivalAt) ?? '';
  return closed ? `ED stay ${span}` : `In ED ${span}`;
}

export function buildBriefModel(
  d: CaseSheetData,
  o: CaseSheetOptions,
  s: SheetSettings,
): CaseSheetModel {
  const c = makeCtx(d, { ...o, range: { kind: 'visit' } }, s);
  const head: Line[] = [
    line(bold('ED BRIEF'), plain(` · ${formatDate(o.now)} · ${formatHHMM(o.now)}`)),
  ];
  const t = d.visit.triage;
  const pl = patientLine(c);
  if (t) pl.push(plain(' · '), bold(triageLabel(t)));
  pl.push(plain(` · ${stayText(c)}`));
  const body: Line[] = [pl, ...briefBody(c, true)];
  const sig = signatureLine(s, formatHHMM(o.now));
  if (sig) body.push(sig);
  return { blocks: [{ kind: 'lines', lines: [...head, ...body] }] };
}

const AIIMS_ORDER: readonly AiimsTriage[] = ['RED', 'YELLOW', 'GREEN'];
const ESI_ORDER: readonly EsiTriage[] = ['ESI1', 'ESI2', 'ESI3', 'ESI4', 'ESI5'];
const cap = (t: string) => t.charAt(0) + t.slice(1).toLowerCase();

/** `Active: 3 (Red 1 · Yellow 2)` — zero counts left out. */
export function activeLine(rows: readonly CaseSheetData[]): string {
  const counts: string[] = [];
  for (const t of AIIMS_ORDER) {
    const n = rows.filter((r) => r.visit.triage === t).length;
    if (n) counts.push(`${cap(t)} ${n}`);
  }
  for (const t of ESI_ORDER) {
    const n = rows.filter((r) => r.visit.triage === t).length;
    if (n) counts.push(`${triageLabel(t)}: ${n}`);
  }
  const none = rows.filter((r) => !r.visit.triage).length;
  if (none && counts.length) counts.push(`Untriaged ${none}`);
  return `Active: ${rows.length}${counts.length ? ` (${counts.join(' · ')})` : ''}`;
}

/** Handover (Appendix B): rows are the active visits in board order. */
export function buildHandoverModel(
  rows: readonly CaseSheetData[],
  o: Pick<CaseSheetOptions, 'now' | 'includeName' | 'maskMrNo' | 'statusEmoji'>,
  s: SheetSettings,
): CaseSheetModel {
  const opts: CaseSheetOptions = {
    ...o,
    range: { kind: 'visit' },
    format: 'brief',
    monitoringStyle: 'trend',
    includeAssessment: false,
    includeNotes: false,
  };
  const blocks: Block[] = [
    {
      kind: 'lines',
      lines: [
        line(bold('ED HANDOVER'), plain(` · ${formatDate(o.now)} · ${formatHHMM(o.now)}`)),
        line(plain(activeLine(rows))),
      ],
    },
  ];
  rows.forEach((d, i) => {
    const c = makeCtx(d, opts, s);
    const bed = d.visit.bed?.trim() ? `Bed ${escapeWa(d.visit.bed.trim())}` : 'No bed';
    const rest = [...idParts(c), ageSexText(c)];
    if (d.visit.triage) rest.push(triageLabel(d.visit.triage));
    rest.push(formatDuration(o.now - d.visit.arrivalAt) ?? '');
    const head = line(
      plain(`${i + 1}. `),
      bold(bed),
      plain(` · ${rest.filter(Boolean).join(' · ')}`),
    );
    blocks.push({ kind: 'lines', lines: [head, ...briefBody(c, false)] });
  });
  const sig = signatureLine(s, formatHHMM(o.now));
  if (sig) blocks.push({ kind: 'lines', lines: [sig] });
  return { blocks };
}

/** Handover order = board order (triage, then arrival) when the caller has none. */
export const byTriage = (a: CaseSheetData, b: CaseSheetData) =>
  triageRank(a.visit.triage) - triageRank(b.visit.triage) || a.visit.arrivalAt - b.visit.arrivalAt;
