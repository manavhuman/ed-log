import { describe, expect, it } from 'vitest';
import { checkHeight, checkWeight, parseDecimal } from './validate';

describe('parseDecimal', () => {
  it('accepts . or , and blank', () => {
    expect(parseDecimal('72.5')).toBe(72.5);
    expect(parseDecimal('72,5')).toBe(72.5);
    expect(parseDecimal(' 170 ')).toBe(170);
    expect(parseDecimal('.5')).toBe(0.5);
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('7a')).toBeNaN();
    expect(parseDecimal('1.2.3')).toBeNaN();
  });
});

describe('weight and height limits', () => {
  it('blocks values outside SPEC §10 limits', () => {
    expect(checkWeight(0.2).error).toBeTruthy();
    expect(checkWeight(0.3).error).toBeUndefined();
    expect(checkWeight(300).error).toBeUndefined();
    expect(checkWeight(301).error).toBeTruthy();
    expect(checkHeight(29).error).toBeTruthy();
    expect(checkHeight(250).error).toBeUndefined();
    expect(checkHeight(Number.NaN).error).toBe('Not a number');
  });

  it('warns when weight changes by more than 10%', () => {
    expect(checkWeight(80, 72).warning).toBeTruthy(); // +11%
    expect(checkWeight(79, 72).warning).toBeUndefined(); // +9.7%
    expect(checkWeight(64, 72).warning).toBeTruthy(); // −11%
  });
});
