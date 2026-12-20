// Small building blocks for case sheet lines. Pure.
import type { Line, Span } from './types';

/**
 * Typed text can't turn bold, italic, struck or monospace in WhatsApp (SPEC §8.2): `*` `_` `~`
 * and backticks become look-alike characters.
 */
export function escapeWa(text: string): string {
  return text.replace(/\*/g, '∗').replace(/_/g, 'ˍ').replace(/~/g, '∼').replace(/`/g, 'ˋ');
}

export const plain = (text: string): Span => ({ text });
export const bold = (text: string): Span => ({ text, bold: true });
export const strike = (text: string): Span => ({ text, strike: true });
/** A line from spans, dropping empty ones. */
export const line = (...spans: (Span | null | undefined | false)[]): Line =>
  spans.filter((s): s is Span => !!s && s.text !== '');

/** Status marks; with emoji off: `[done]`, `[pending]`, `!`. */
export interface Marks {
  done: string;
  pending: string;
  warn: string;
}
export function marks(statusEmoji: boolean): Marks {
  return statusEmoji
    ? { done: '✅', pending: '⏳', warn: '⚠️' }
    : { done: '[done]', pending: '[pending]', warn: '!' };
}

/** `…3456` — the last 4 characters (SPEC §8.1 mask MR No.). */
export function maskMr(mrNo: string): string {
  return mrNo.length <= 4 ? mrNo : `…${mrNo.slice(-4)}`;
}

/**
 * Sampling rule (SPEC §8.2): 5 values or fewer → all; otherwise indices
 * Math.round(i × (n − 1) / 4) for i = 0…4.
 */
export function sample<T>(values: readonly T[]): T[] {
  const n = values.length;
  if (n <= 5) return [...values];
  return [0, 1, 2, 3, 4].map((i) => values[Math.round((i * (n - 1)) / 4)]!);
}
