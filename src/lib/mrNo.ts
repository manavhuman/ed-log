// MR No. rules — SPEC §4, §10 and §0.3 #6.
import type { Ms } from './time';

/** Trim, uppercase, drop spaces (spaces aren't allowed characters, SPEC §10). */
export function normalizeMrNo(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export interface MrNoCheck {
  /** Normalised value. */
  value: string;
  /** Blocks saving. */
  error?: string;
  /** Shown in amber; saving allowed. */
  warning?: string;
}

const TEMP_RE = /^TMP-\d{6}-\d{2,}$/;

export function isTempMrNo(mrNo: string): boolean {
  return TEMP_RE.test(mrNo);
}

export function isDemoMrNo(mrNo: string): boolean {
  return mrNo.startsWith('DEMO-');
}

export function checkMrNo(raw: string): MrNoCheck {
  const value = normalizeMrNo(raw);
  if (value === '') return { value, error: 'Enter the MR No.' };
  if (!/^[A-Z0-9/-]+$/.test(value)) return { value, error: 'Use letters, digits, / and - only' };
  if (isTempMrNo(value) || isDemoMrNo(value)) return { value };
  if (value.length < 3) return { value, warning: 'Shorter than 3 characters — check it' };
  if (!/^\d{6}$/.test(value)) return { value, warning: 'Not 6 digits — check it' };
  return { value };
}

const pad2 = (n: number): string => (n < 10 ? `0${n}` : String(n));

/** `TMP-YYMMDD-` for the local calendar day of `now`. */
export function tempMrPrefix(now: Ms): string {
  const d = new Date(now);
  return `TMP-${pad2(d.getFullYear() % 100)}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-`;
}

/** Next temp ID for the day, given every MR No. already used with today's prefix. */
export function nextTempMrNo(existing: readonly string[], now: Ms): string {
  const prefix = tempMrPrefix(now);
  let max = 0;
  for (const mr of existing) {
    if (!mr.startsWith(prefix)) continue;
    const n = Number(mr.slice(prefix.length));
    if (Number.isInteger(n) && n > max) max = n;
  }
  return `${prefix}${pad2(max + 1)}`;
}
