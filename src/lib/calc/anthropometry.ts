// BMI, PBW, tidal volume and BSA — SPEC §7. Return null when an input is missing; never 0.
import type { AgeUnit, Anthro, AnthroKind, Sex } from '../../db/types';

const ok = (n: number | null | undefined): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n > 0;

/** kg / m² */
export function bmi(weightKg: number | null | undefined, heightCm: number | null | undefined) {
  if (!ok(weightKg) || !ok(heightCm)) return null;
  const m = heightCm / 100;
  return weightKg / (m * m);
}

/**
 * ARDSnet predicted body weight. Only for sex M/F, and adults (age ≥ 18 y) or age unknown.
 */
export function pbw(
  sex: Sex | undefined,
  heightCm: number | null | undefined,
  age?: { value: number; unit: AgeUnit },
): number | null {
  if (!ok(heightCm)) return null;
  if (age && (age.unit !== 'y' || age.value < 18)) return null;
  let kg: number;
  switch (sex) {
    case 'M':
      kg = 50 + 0.91 * (heightCm - 152.4);
      break;
    case 'F':
      kg = 45.5 + 0.91 * (heightCm - 152.4);
      break;
    case 'O':
    case undefined:
      return null;
  }
  return kg > 0 ? kg : null; // very short adults: the formula breaks down
}

/** 6 and 8 mL/kg PBW. */
export function tidalVolumeRange(pbwKg: number | null): { low: number; high: number } | null {
  if (!ok(pbwKg)) return null;
  return { low: 6 * pbwKg, high: 8 * pbwKg };
}

/** Mosteller, m². */
export function bsa(heightCm: number | null | undefined, weightKg: number | null | undefined) {
  if (!ok(heightCm) || !ok(weightKg)) return null;
  return Math.sqrt((heightCm * weightKg) / 3600);
}

/** Most recent live entry of a kind (any method) — the weight used by every calculation. */
export function latestAnthro(rows: readonly Anthro[], kind: AnthroKind): Anthro | null {
  let best: Anthro | null = null;
  for (const r of rows) {
    if (r.kind !== kind || r.deletedAt !== undefined) continue;
    if (!best || r.at > best.at || (r.at === best.at && r.createdAt > best.createdAt)) best = r;
  }
  return best;
}
