import { describe, expect, it } from 'vitest';
import { formatFixed, roundHalfUp, roundToStep } from './units';

describe('roundHalfUp', () => {
  it('rounds halves up where toFixed would not', () => {
    expect((1.005).toFixed(2)).toBe('1.00');
    expect(roundHalfUp(1.005, 2)).toBe(1.01);
    expect(roundHalfUp(60.666667)).toBe(61);
    expect(roundHalfUp(93.333333)).toBe(93);
    expect(roundHalfUp(24.5)).toBe(25);
    expect(roundHalfUp(38.777778, 1)).toBe(38.8);
    expect(roundHalfUp(0.5555, 2)).toBe(0.56);
  });

  it('is symmetric for negatives', () => {
    expect(roundHalfUp(-2.5)).toBe(-3);
    expect(roundHalfUp(-350.4)).toBe(-350);
  });
});

describe('formatFixed', () => {
  it('pads decimals', () => {
    expect(formatFixed(5, 1)).toBe('5.0');
    expect(formatFixed(24.913, 1)).toBe('24.9');
    expect(formatFixed(-0.04, 1)).toBe('0.0');
  });
});

describe('roundToStep', () => {
  it('rounds to the nearest 10', () => {
    expect(roundToStep(396.096, 10)).toBe(400);
    expect(roundToStep(528.128, 10)).toBe(530);
    expect(roundToStep(395, 10)).toBe(400);
  });
});
