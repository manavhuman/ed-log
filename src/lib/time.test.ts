import { describe, expect, it } from 'vitest';
import {
  HOUR,
  MINUTE,
  atLocalTime,
  formatDate,
  formatDateTime,
  formatDuration,
  formatHHMM,
  startOfHour,
} from './time';

// 19 Dec 2026 14:00 IST = 08:30 UTC
const T1400 = Date.UTC(2026, 11, 19, 8, 30);

describe('time zone', () => {
  it('tests run in Asia/Kolkata (UTC+05:30)', () => {
    expect(new Date(T1400).getTimezoneOffset()).toBe(-330);
  });
});

describe('formatters', () => {
  it('formats HH:MM in 24-hour local time', () => {
    expect(formatHHMM(T1400)).toBe('14:00');
    expect(formatHHMM(T1400 - 5 * HOUR - 20 * MINUTE)).toBe('08:40');
    expect(formatHHMM(Date.UTC(2026, 11, 19, 18, 35))).toBe('00:05');
  });

  it('formats dates like the case sheet', () => {
    expect(formatDate(T1400)).toBe('19 Dec 2026');
    expect(formatDate(Date.UTC(2026, 0, 1, 0, 0))).toBe('1 Jan 2026');
    expect(formatDateTime(T1400)).toBe('19 Dec 2026, 14:00');
  });

  it('formats durations', () => {
    expect(formatDuration(5 * HOUR + 20 * MINUTE)).toBe('5h 20m');
    expect(formatDuration(3 * HOUR + 5 * MINUTE)).toBe('3h 05m'); // Appendix B
    expect(formatDuration(45 * MINUTE + 59_000)).toBe('45m');
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(27 * HOUR + 10 * MINUTE)).toBe('1d 3h');
    expect(formatDuration(-1)).toBeNull();
  });
});

describe('window helpers', () => {
  it('finds the start of the local hour', () => {
    expect(formatHHMM(startOfHour(T1400 - 80 * MINUTE))).toBe('12:00');
  });

  it('sets a local clock time on the same day', () => {
    expect(formatDateTime(atLocalTime(T1400, 8, 0))).toBe('19 Dec 2026, 08:00');
  });
});

describe('datetime-local helpers', () => {
  it('round-trips local time', async () => {
    const { toDateTimeLocalValue, fromDateTimeLocalValue, isSameLocalDay } = await import('./time');
    expect(toDateTimeLocalValue(T1400)).toBe('2026-12-19T14:00');
    expect(fromDateTimeLocalValue('2026-12-19T14:00')).toBe(T1400);
    expect(fromDateTimeLocalValue('nonsense')).toBeNull();
    expect(isSameLocalDay(T1400, T1400 + 9 * HOUR + 59 * MINUTE)).toBe(true);
    expect(isSameLocalDay(T1400, T1400 + 10 * HOUR)).toBe(false); // past midnight IST
  });
});
