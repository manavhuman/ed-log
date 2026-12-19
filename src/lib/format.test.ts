import { describe, expect, it } from 'vitest';
import { formatAgeSex, formatAnthro, triageLabel } from './format';

describe('format', () => {
  it('age/sex', () => {
    expect(formatAgeSex({ value: 58, unit: 'y' }, 'M')).toBe('58 y/M');
    expect(formatAgeSex({ value: 3, unit: 'm' }, 'F')).toBe('3 m/F');
    expect(formatAgeSex(undefined, 'O')).toBe('O');
    expect(formatAgeSex()).toBe('');
  });

  it('weight and height with method (SPEC §8.2)', () => {
    expect(formatAnthro({ kind: 'weight', value: 72, method: 'measured' })).toBe(
      '72 kg (measured)',
    );
    expect(formatAnthro({ kind: 'weight', value: 72, method: 'estimated' })).toBe('~72 kg (est.)');
    expect(formatAnthro({ kind: 'height', value: 170, method: 'stated' })).toBe('170 cm (stated)');
  });

  it('triage labels', () => {
    expect(triageLabel('RED')).toBe('RED');
    expect(triageLabel('ESI2')).toBe('ESI 2');
  });
});
