import { describe, expect, it } from 'vitest';
import { daysBetween, formatDate, localToday, startYear } from '../../src/lib/dates';
import { courseInSemester, normaliseTitle, periodsForSemester } from '../../src/rules';
import { course, rules } from './fixtures';

describe('dates', () => {
  it('localToday uses local calendar parts, not UTC', () => {
    expect(localToday(new Date(2026, 11, 5, 23, 59))).toBe('2026-12-05');
    expect(localToday(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01');
  });
  it('daysBetween counts calendar days across a DST change', () => {
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2);
    expect(daysBetween('2026-12-20', '2026-07-15')).toBe(-158);
  });
  it('formats and parses', () => {
    expect(formatDate('2026-07-15')).toBe('15 July 2026');
    expect(startYear('2027-28')).toBe(2027);
    expect(() => formatDate('15/07/2026')).toThrow('Bad date');
  });
});

describe('helpers', () => {
  it('maps semesters to periods', () => {
    expect(periodsForSemester(rules, 'semester1')).toEqual([1, 2]);
    expect(periodsForSemester(rules, 'semester2')).toEqual([4, 5]);
    expect(periodsForSemester(rules, 'fullYear')).toEqual([1, 2, 4, 5]);
    expect(periodsForSemester(rules, null)).toEqual([]);
  });
  it('shows a multi-period course in either semester it runs in', () => {
    const c = course('EBC2059', { periods: [1, 4] });
    expect(courseInSemester(c, rules, 'semester2')).toBe(true);
    expect(courseInSemester(course('X', { periods: [5] }), rules, 'semester1')).toBe(false);
  });
  it('normalises titles', () => {
    expect(normaliseTitle('Behavioural Economics (IB/IBE)')).toBe('behavioural economics');
  });
});
