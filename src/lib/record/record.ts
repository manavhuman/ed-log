// Diagnosis, plan, investigations, assessment and disposition helpers — SPEC §5.3. Pure.
import type {
  Diagnosis,
  DiagnosisStatus,
  Investigation,
  InvestigationStatus,
  Ms,
  PlanItem,
  Visit,
} from '../../db/types';
import { formatHHMM, MINUTE } from '../time';

const DX_CYCLE: readonly DiagnosisStatus[] = ['provisional', 'working', 'final', 'ruled out'];

/** Tap cycles provisional → working → final → ruled out → provisional. */
export function nextDiagnosisStatus(s: DiagnosisStatus): DiagnosisStatus {
  return DX_CYCLE[(DX_CYCLE.indexOf(s) + 1) % DX_CYCLE.length]!;
}

/** Ordered → Awaiting → Resulted; null once resulted. */
export function nextInvestigationStatus(s: InvestigationStatus): InvestigationStatus | null {
  switch (s) {
    case 'ordered':
      return 'awaiting';
    case 'awaiting':
      return 'resulted';
    case 'resulted':
      return null;
  }
}

const live = <T extends { deletedAt?: Ms }>(rows: readonly T[]) =>
  rows.filter((r) => r.deletedAt === undefined);

export function byOrder<T extends { order: number; createdAt: Ms }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

/** Board `⏳ n`: pending plan items + ordered/awaiting investigations. */
export function pendingCount(plan: readonly PlanItem[], inv: readonly Investigation[]): number {
  return (
    live(plan).filter((p) => p.status === 'pending').length +
    live(inv).filter((i) => i.status !== 'resulted').length
  );
}

/** Board line 2: the first diagnosis that isn't ruled out, else the first complaint. */
export function boardSummary(visit: Visit, dx: readonly Diagnosis[]): string | undefined {
  const top = byOrder(live(dx)).find((d) => d.status !== 'ruled out');
  return top?.text ?? visit.complaints[0]?.text;
}

/** Plan list order: pending, then done (by time), then cancelled. */
export function sortPlan(items: readonly PlanItem[]): PlanItem[] {
  const rank = { pending: 0, done: 1, cancelled: 2 } as const;
  return [...live(items)].sort(
    (a, b) =>
      rank[a.status] - rank[b.status] ||
      (a.status === 'done' ? (a.doneAt ?? 0) - (b.doneAt ?? 0) : 0) ||
      a.order - b.order ||
      a.createdAt - b.createdAt,
  );
}

/** Investigations list order: pending first (oldest first), then resulted by result time. */
export function sortInvestigations(rows: readonly Investigation[]): Investigation[] {
  return [...live(rows)].sort(
    (a, b) =>
      Number(a.status === 'resulted') - Number(b.status === 'resulted') ||
      a.statusAt - b.statusAt ||
      a.createdAt - b.createdAt,
  );
}

/** One-tap "Normal" templates for the exam (SPEC §5.3). */
export const NORMAL_EXAM = {
  cvs: 'S1 S2 +, no murmur',
  rs: 'B/L AE +, NVBS, no added sounds',
  pa: 'soft, non-tender, BS +',
  cns: 'conscious, oriented, NFND',
} as const;

/** `Admitted – ICU/HDU (MICU) 14:30` (SPEC §8.2 Disposition). */
export function dispositionLine(d: NonNullable<Visit['disposition']>): string {
  const to = d.to?.trim() ? ` (${d.to.trim()})` : '';
  return `${d.type}${to} ${formatHHMM(d.at)}`;
}

/**
 * A logged time (note, investigation): more than 5 min ahead blocks; more than 24 h before
 * arrival only warns (SPEC §10).
 */
export function checkLogTime(
  at: Ms | null,
  arrivalAt: Ms,
  now: Ms,
): { error?: string; warning?: string } {
  if (at === null) return { error: 'Enter a valid time' };
  if (at > now + 5 * MINUTE) return { error: 'Can’t be more than 5 minutes ahead' };
  if (at < arrivalAt - 24 * 60 * MINUTE) return { warning: 'More than 24 h before arrival' };
  return {};
}

/** An event time (disposition, result…) can't precede arrival or be > 5 min ahead. */
export function checkEventTime(at: Ms | null, arrivalAt: Ms, now: Ms): string | undefined {
  if (at === null) return 'Enter a valid time';
  if (at < arrivalAt) return `Can’t be before arrival (${formatHHMM(arrivalAt)})`;
  if (at > now + 5 * MINUTE) return 'Can’t be more than 5 minutes ahead';
  return undefined;
}
