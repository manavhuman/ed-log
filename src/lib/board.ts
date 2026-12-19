// Board filtering, search and sort — SPEC §5.1. Pure: `now` is passed in.
import type { Patient, Visit } from '../db/types';
import { isSameLocalDay, type Ms } from './time';
import { triageRank } from './format';

export type BoardFilter = 'active' | 'today' | 'closed' | 'all';
export type BoardSort = 'triage' | 'bed';

export interface BoardRow {
  visit: Visit;
  patient: Patient;
}

export function buildBoard(
  visits: readonly Visit[],
  patients: ReadonlyMap<string, Patient>,
  opts: {
    filter: BoardFilter;
    query: string;
    sort: BoardSort;
    now: Ms;
    /** Diagnosis texts per visit, searched too. */
    diagnoses?: ReadonlyMap<string, readonly { text: string }[]>;
  },
): BoardRow[] {
  const rows: BoardRow[] = [];
  for (const visit of visits) {
    if (visit.deletedAt !== undefined) continue;
    const patient = patients.get(visit.patientId);
    if (!patient) continue;
    if (!passesFilter(visit, opts.filter, opts.now)) continue;
    const dx = opts.diagnoses?.get(visit.id)?.map((d) => d.text) ?? [];
    if (!matchesQuery({ visit, patient }, opts.query, dx)) continue;
    rows.push({ visit, patient });
  }
  return rows.sort((a, b) => compareRows(a, b, opts.sort));
}

function passesFilter(v: Visit, f: BoardFilter, now: Ms): boolean {
  switch (f) {
    case 'active':
      return v.status === 'active';
    case 'closed':
      return v.status === 'closed';
    case 'today':
      return isSameLocalDay(v.arrivalAt, now);
    case 'all':
      return true;
  }
}

/** Matches MR No., name, bed, complaints and diagnoses (`extra`), case-insensitively. */
export function matchesQuery(row: BoardRow, query: string, extra: readonly string[] = []): boolean {
  const q = query.trim().toLowerCase();
  if (q === '') return true;
  const qNoSpace = q.replace(/\s+/g, '');
  const hay = [
    row.patient.name ?? '',
    row.visit.bed ?? '',
    ...row.visit.complaints.map((c) => c.text),
    ...extra,
  ];
  return (
    row.patient.mrNo.toLowerCase().includes(qNoSpace) ||
    hay.some((h) => h.toLowerCase().includes(q))
  );
}

function compareRows(a: BoardRow, b: BoardRow, sort: BoardSort): number {
  // Active visits always come before closed ones.
  const status = Number(a.visit.status === 'closed') - Number(b.visit.status === 'closed');
  if (status !== 0) return status;
  if (a.visit.status === 'closed') return b.visit.arrivalAt - a.visit.arrivalAt; // newest first
  if (sort === 'bed') {
    const bed = compareBeds(a.visit.bed, b.visit.bed);
    if (bed !== 0) return bed;
  } else {
    const t = triageRank(a.visit.triage) - triageRank(b.visit.triage);
    if (t !== 0) return t;
  }
  return a.visit.arrivalAt - b.visit.arrivalAt; // longest in ED first
}

/** Natural order: R2 < R10, beds without a number by text, no bed last. */
export function compareBeds(a: string | undefined, b: string | undefined): number {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  const pa = a.toUpperCase().match(/\d+|\D+/g) ?? [];
  const pb = b.toUpperCase().match(/\d+|\D+/g) ?? [];
  for (let i = 0; i < Math.min(pa.length, pb.length); i++) {
    const x = pa[i]!;
    const y = pb[i]!;
    if (x === y) continue;
    const nx = /^\d/.test(x);
    const ny = /^\d/.test(y);
    if (nx && ny) return Number(x) - Number(y);
    return x < y ? -1 : 1;
  }
  return pa.length - pb.length;
}
