import { describe, expect, it } from 'vitest';
import {
  addMonths,
  dayInMonth,
  daysLeftInMonth,
  formatLong,
  isoWeek,
  isValidIsoDate,
  monthDiff,
  monthLong,
  weekRange,
} from './dates';

describe('dates', () => {
  it('names the day as the concept does', () => {
    expect(formatLong('2026-12-10')).toBe('Donnerstag, 10. Dezember');
    expect(monthLong('2027-01')).toBe('Januar 2027');
  });
  it('counts the days left, today included: 22 on 10 December', () => {
    expect(daysLeftInMonth('2026-12-10')).toBe(22);
    expect(daysLeftInMonth('2026-12-31')).toBe(1);
    expect(daysLeftInMonth('2028-02-01')).toBe(29);
  });
  it('runs the week from Monday to Sunday: 7 to 13 December is week 50', () => {
    expect(weekRange('2026-12-10')).toEqual({ start: '2026-12-07', end: '2026-12-13' });
    expect(weekRange('2026-12-13')).toEqual({ start: '2026-12-07', end: '2026-12-13' });
    expect(weekRange('2026-12-07')).toEqual({ start: '2026-12-07', end: '2026-12-13' });
    expect(isoWeek('2026-12-10')).toBe(50);
    expect(isoWeek('2027-01-01')).toBe(53);
    expect(isoWeek('2027-01-04')).toBe(1);
    expect(weekRange('2027-01-01')).toEqual({ start: '2026-12-28', end: '2027-01-03' });
  });
  it('moves through months and years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2026-10', -12)).toBe('2025-10');
    expect(monthDiff('2027-01', '2027-07')).toBe(6);
    expect(monthDiff('2027-07', '2027-01')).toBe(-6);
  });
  it('moves a day 31 to the last day of a short month', () => {
    expect(dayInMonth('2027-02', 31)).toBe('2027-02-28');
    expect(dayInMonth('2028-02', 30)).toBe('2028-02-29');
    expect(dayInMonth('2027-01', 15)).toBe('2027-01-15');
  });
  it('checks dates', () => {
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2028-02-29')).toBe(true);
    expect(isValidIsoDate('2026-12-1')).toBe(false);
  });
});
