import { describe, expect, it } from 'vitest';
import { checkMrNo, isTempMrNo, nextTempMrNo, normalizeMrNo, tempMrPrefix } from './mrNo';

const NOW = Date.UTC(2026, 11, 19, 8, 30); // 19 Dec 2026 IST

describe('MR No.', () => {
  it('normalises', () => {
    expect(normalizeMrNo('  123 456 ')).toBe('123456');
    expect(normalizeMrNo('ab/12-x')).toBe('AB/12-X');
  });

  it('accepts six digits silently (Manav’s hospital)', () => {
    expect(checkMrNo('123456')).toEqual({ value: '123456' });
  });

  it('warns but allows other formats', () => {
    expect(checkMrNo('12345').warning).toBe('Not 6 digits — check it');
    expect(checkMrNo('AB/1234').warning).toBeTruthy();
    expect(checkMrNo('12').warning).toBe('Shorter than 3 characters — check it');
    expect(checkMrNo('12').error).toBeUndefined();
  });

  it('does not warn for temp and demo IDs', () => {
    expect(checkMrNo('TMP-261219-01')).toEqual({ value: 'TMP-261219-01' });
    expect(checkMrNo('demo-001')).toEqual({ value: 'DEMO-001' });
  });

  it('blocks blanks and other characters', () => {
    expect(checkMrNo('   ').error).toBeTruthy();
    expect(checkMrNo('12#45').error).toBe('Use letters, digits, / and - only');
  });

  it('builds temp IDs per local day', () => {
    expect(tempMrPrefix(NOW)).toBe('TMP-261219-');
    expect(nextTempMrNo([], NOW)).toBe('TMP-261219-01');
    expect(nextTempMrNo(['TMP-261219-01', 'TMP-261219-07', 'TMP-261218-09'], NOW)).toBe(
      'TMP-261219-08',
    );
    expect(isTempMrNo('TMP-261219-08')).toBe(true);
    expect(isTempMrNo('123456')).toBe(false);
  });
});
