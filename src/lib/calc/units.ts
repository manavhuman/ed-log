// Rounding for display only (SPEC §7). Never round stored values.

/**
 * Half-up rounding (away from zero for negatives) that doesn't suffer from binary floating
 * point: roundHalfUp(1.005, 2) = 1.01 (toFixed gives 1.00).
 */
export function roundHalfUp(value: number, dp = 0): number {
  if (!Number.isFinite(value)) return value;
  const sign = value < 0 ? -1 : 1;
  const shifted = Number(`${Math.abs(value)}e${dp}`);
  return sign * Number(`${Math.round(shifted)}e${-dp}`);
}

/** Rounded half-up and printed with exactly `dp` decimals: formatFixed(5, 1) = "5.0". */
export function formatFixed(value: number, dp = 0): string {
  const r = roundHalfUp(value, dp);
  return (Object.is(r, -0) ? 0 : r).toFixed(dp);
}

/** Rounded to the nearest `step` (e.g. 10 mL), half-up. */
export function roundToStep(value: number, step: number): number {
  return roundHalfUp(value / step) * step;
}
