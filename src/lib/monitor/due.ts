// Vitals-due badge — SPEC §6.2. Pure.
import type { VitalsFields } from '../../db/types';
import { formatDuration, MINUTE } from '../time';

/**
 * A "vitals set" for the due badge has at least one core observation (HR, BP, RR, SpO2, temp,
 * ACVPU or GCS). A CBG-, pain- or I/O-only entry doesn't reset the clock.
 */
export function isObservationSet(v: VitalsFields): boolean {
  return (
    v.hr !== undefined ||
    v.sbp !== undefined ||
    v.dbp !== undefined ||
    v.rr !== undefined ||
    v.spo2 !== undefined ||
    v.tempC !== undefined ||
    v.acvpu !== undefined ||
    v.gcs !== undefined
  );
}

/** Time of the last set with a core observation (sets in any order); null if none. */
export function lastObservationAt(sets: readonly VitalsFields[]): number | null {
  let at: number | null = null;
  for (const s of sets) if (isObservationSet(s) && (at === null || s.at > at)) at = s.at;
  return at;
}

export type DueState =
  | { kind: 'no vitals' }
  | { kind: 'ok' }
  | { kind: 'soon'; inMs: number }
  | { kind: 'due' }
  | { kind: 'overdue'; byMs: number };

export function vitalsDue(lastVitalsAt: number | null, everyMin: number, now: number): DueState {
  if (lastVitalsAt === null) return { kind: 'no vitals' };
  const diff = now - (lastVitalsAt + everyMin * MINUTE);
  if (diff < -15 * MINUTE) return { kind: 'ok' };
  if (diff < 0) return { kind: 'soon', inMs: -diff };
  if (diff <= 15 * MINUTE) return { kind: 'due' };
  return { kind: 'overdue', byMs: diff };
}

/** `due in 12m` · `due now` · `overdue 40m` · `no vitals`; null when nothing to show. */
export function dueLabel(s: DueState): string | null {
  switch (s.kind) {
    case 'ok':
      return null;
    case 'no vitals':
      return 'no vitals';
    case 'soon':
      return `due in ${Math.ceil(s.inMs / MINUTE)}m`;
    case 'due':
      return 'due now';
    case 'overdue':
      return `overdue ${formatDuration(s.byMs) ?? ''}`;
  }
}
