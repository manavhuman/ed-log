// Input parsing and limits — SPEC §10.

export interface FieldCheck {
  /** Blocks saving. */
  error?: string;
  /** Amber; saving allowed. */
  warning?: string;
}

/**
 * Parses a typed number, accepting `.` or `,` as the decimal separator.
 * Blank → null. Not a number → NaN.
 */
export function parseDecimal(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(t)) return Number.NaN;
  return Number(t);
}

export const LIMITS = {
  weightKg: { min: 0.3, max: 300 },
  heightCm: { min: 30, max: 250 },
  ageY: { min: 0, max: 130 },
} as const;

export function checkRange(
  value: number,
  limits: { min: number; max: number },
  unit: string,
): FieldCheck {
  if (Number.isNaN(value)) return { error: 'Not a number' };
  if (value < limits.min || value > limits.max) {
    return { error: `Must be ${limits.min}–${limits.max} ${unit}`.trim() };
  }
  return {};
}

/** Weight: hard limits, plus a warning when it differs from the last weight by more than 10%. */
export function checkWeight(kg: number, lastKg?: number): FieldCheck {
  const range = checkRange(kg, LIMITS.weightKg, 'kg');
  if (range.error) return range;
  if (lastKg !== undefined && lastKg > 0 && Math.abs(kg - lastKg) / lastKg > 0.1) {
    return { warning: `Differs from last weight (${lastKg} kg) by more than 10%` };
  }
  return {};
}

export function checkHeight(cm: number): FieldCheck {
  return checkRange(cm, LIMITS.heightCm, 'cm');
}
