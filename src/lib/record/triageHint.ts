// AIIMS red physiology criteria — SPEC §5.2 step 4. A hint only: never changes the triage.
import type { VitalsFields } from '../../db/types';
import { shockIndex } from '../calc/vitals';

/** The criteria the set meets, in SPEC order, e.g. `['SBP < 90', 'SI > 1']`. */
export function aiimsRedCriteria(v: VitalsFields): string[] {
  const out: string[] = [];
  if (v.rr !== undefined && v.rr > 22) out.push('RR > 22');
  if (v.rr !== undefined && v.rr < 10) out.push('RR < 10');
  if (v.spo2 !== undefined && v.spo2 < 90) out.push('SpO2 < 90%');
  if (v.hr !== undefined && v.hr < 50) out.push('HR < 50');
  if (v.hr !== undefined && v.hr > 120) out.push('HR > 120');
  if (v.sbp !== undefined && v.sbp > 220) out.push('SBP > 220');
  if (v.dbp !== undefined && v.dbp > 110) out.push('DBP > 110');
  if (v.sbp !== undefined && v.sbp < 90) out.push('SBP < 90');
  if (v.dbp !== undefined && v.dbp < 60) out.push('DBP < 60');
  const si = shockIndex(v.hr, v.sbp);
  if (si !== null && si > 1) out.push('SI > 1');
  if (v.acvpu === 'V' || v.acvpu === 'P' || v.acvpu === 'U') out.push(`ACVPU ${v.acvpu}`);
  return out;
}

/**
 * Hint text when the first vitals set of the visit meets any criterion and triage isn't RED.
 * Only for the AIIMS scale (an ESI triage, or the ESI setting, gives no hint).
 */
export function triageHint(
  firstSet: VitalsFields | undefined,
  triage: string | undefined,
  scale: 'AIIMS' | 'ESI',
): string | null {
  if (scale !== 'AIIMS' || !firstSet || triage === 'RED' || triage?.startsWith('ESI')) return null;
  const hits = aiimsRedCriteria(firstSet);
  return hits.length > 0 ? `Meets AIIMS red criteria: ${hits.join(', ')}` : null;
}
