// Shared inputs for the section builders. Pure.
import type { Visit } from '../../db/types';
import { latestAnthro } from '../calc/anthropometry';
import type { IoData } from '../calc/fluids';
import type { News2Context } from '../calc/news2';
import { ageInYears } from '../calc/vitals';
import { formatAgeSex, triageLabel } from '../format';
import { bold, escapeWa, line, marks, maskMr, plain, type Marks } from './text';
import type { CaseSheetData, CaseSheetOptions, Line, SheetSettings, Span } from './types';
import { sheetWindow, type SheetWindow } from './window';

export interface Ctx {
  d: CaseSheetData;
  o: CaseSheetOptions;
  s: SheetSettings;
  w: SheetWindow;
  m: Marks;
  weightKg: number | null;
  /** Fluid data with capAt = the sheet's asOf. */
  io: IoData;
  news2: News2Context;
}

export function news2ContextFor(visit: Visit): News2Context {
  return { scale: visit.news2Scale, ageYears: ageInYears(visit.age), pregnant: visit.pregnant };
}

export function makeCtx(d: CaseSheetData, o: CaseSheetOptions, s: SheetSettings): Ctx {
  const w = sheetWindow(d.visit, o.range, o.now);
  const weights = d.anthro.filter((a) => a.at <= w.asOf);
  return {
    d,
    o,
    s,
    w,
    m: marks(o.statusEmoji),
    weightKg: latestAnthro(weights, 'weight')?.value ?? null,
    io: { fluids: d.fluids, treatments: d.treatments, infusions: d.infusions, capAt: w.asOf },
    news2: news2ContextFor(d.visit),
  };
}

/** `DEMO-001` or `…0001`, then the name when included. */
export function idParts(c: Ctx): string[] {
  const { patient } = c.d;
  const mr = c.o.maskMrNo ? maskMr(patient.mrNo) : patient.mrNo;
  const name = c.o.includeName && patient.name?.trim() ? escapeWa(patient.name.trim()) : '';
  return [escapeWa(mr), name].filter(Boolean);
}

/** `58 y/M (pregnant)` */
export function ageSexText(c: Ctx): string {
  const { visit, patient } = c.d;
  const as = formatAgeSex(visit.age, patient.sex);
  return visit.pregnant ? `${as} (pregnant)`.trim() : as;
}

/** `*MR:* DEMO-001 · 58 y/M · Bed R2` (+ ` · *MLC* {no}`). SPEC §8.2. */
export function patientLine(c: Ctx): Line {
  const { visit } = c.d;
  const rest = [...idParts(c), ageSexText(c)];
  if (visit.bed?.trim()) rest.push(`Bed ${escapeWa(visit.bed.trim())}`);
  const spans: Span[] = [bold('MR:'), plain(` ${rest.filter(Boolean).join(' · ')}`)];
  if (visit.mlc) {
    spans.push(plain(' · '), bold('MLC'));
    if (visit.mlcNo?.trim()) spans.push(plain(` ${escapeWa(visit.mlcNo.trim())}`));
  }
  return line(...spans);
}

/** Triage as spans: `Triage *RED*` / `ESI *2*`. */
export function triageSpans(c: Ctx): Span[] {
  const t = c.d.visit.triage;
  if (!t) return [];
  if (t.startsWith('ESI')) return [plain('ESI '), bold(t.slice(3))];
  return [plain('Triage '), bold(triageLabel(t))];
}

/** `— Dr Manav, DNB EM Resident · 14:00` or null when no name is set. */
export function signatureLine(s: SheetSettings, hhmm: string): Line | null {
  const name = s.doctorName.trim();
  if (!name) return null;
  const who = s.designation.trim() ? `${name}, ${s.designation.trim()}` : name;
  return line(plain(`— ${escapeWa(who)} · ${hhmm}`));
}
