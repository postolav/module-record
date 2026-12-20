import { describe, expect, it } from 'vitest';
import { MOBILITY_WINDOW, parseRecords, rankByRecords, replacedText, supportFor, type DecisionRecord, type Outcome } from '../../src/lib/records';

let n = 0;
const rec = (hostCode: string, outcome: Outcome, homeCode = 'T1'): DecisionRecord => ({ id: String(++n), cohort: '2025-26', hostCode, homeCode, outcome });
const times = (k: number, make: () => DecisionRecord) => Array.from({ length: k }, make);

describe('past-student records', () => {
  it('counts only decided records for the student\'s own Trinity modules', () => {
    const r = [rec('A', 'counted'), rec('A', 'notCounted'), rec('A', 'pending'), rec('A', 'counted', 'T9'), rec('B', 'counted')];
    expect(supportFor('A', r, ['T1'])).toEqual({ counted: 1, decided: 2 });
    expect(supportFor('A', r, ['T1', 'T9'])).toEqual({ counted: 2, decided: 3 });
    expect(supportFor('A', r, [])).toEqual({ counted: 0, decided: 0 });
  });

  it('counts mobility-window records for every student, in the same number', () => {
    const r = [rec('A', 'counted', MOBILITY_WINDOW), rec('A', 'pending', MOBILITY_WINDOW), rec('A', 'notCounted'), rec('A', 'counted', 'T9')];
    expect(supportFor('A', r, ['T5'])).toEqual({ counted: 1, decided: 1 });
    expect(supportFor('A', r, ['T1'])).toEqual({ counted: 1, decided: 2 });
    expect(rankByRecords([{ code: 'B' }, { code: 'A' }], r, ['T5']).backed.map((x) => x.course.code)).toEqual(['A']);
    expect(parseRecords(r)).toEqual(r);
  });

  it('says what a course was meant to count towards', () => {
    const modules = [{ code: 'T1', name: 'Marketing' }];
    expect(replacedText(MOBILITY_WINDOW, modules)).toBe('as part of a mobility window');
    expect(replacedText('T1', modules)).toBe('in place of Marketing');
    expect(replacedText('T9', modules)).toBe('in place of T9');
  });

  it('puts the strongest support first, unrecorded next and never-counted last', () => {
    const courses = ['never', 'none', 'one', 'many', 'half'].map((code) => ({ code }));
    const r = [
      rec('never', 'notCounted'),
      rec('one', 'counted'),
      ...times(9, () => rec('many', 'counted')),
      rec('many', 'notCounted'),
      rec('half', 'counted'),
      rec('half', 'notCounted'),
    ];
    const { backed, rest } = rankByRecords(courses, r, ['T1']);
    expect(backed.map((x) => x.course.code)).toEqual(['many', 'one', 'half']);
    expect(rest.map((x) => x.course.code)).toEqual(['none', 'never']);
  });

  it('breaks ties by number of decisions, then keeps catalogue order', () => {
    const r = [rec('A', 'counted'), ...times(3, () => rec('B', 'counted')), rec('B', 'notCounted'), rec('C', 'counted')];
    expect(rankByRecords([{ code: 'A' }, { code: 'C' }, { code: 'B' }], r, ['T1']).backed.map((x) => x.course.code)).toEqual(['B', 'A', 'C']);
  });

  it('leaves the catalogue order alone when there are no records', () => {
    const { backed, rest } = rankByRecords([{ code: 'B' }, { code: 'A' }], [], ['T1']);
    expect(backed).toEqual([]);
    expect(rest.map((x) => x.course.code)).toEqual(['B', 'A']);
  });

  it('reads database rows and drops anything unreadable', () => {
    const good = rec('A', 'counted');
    expect(parseRecords([good, { ...good, outcome: 'maybe' }, 5])).toEqual([good]);
    expect(parseRecords(null)).toEqual([]);
    expect(parseRecords({ a: 1 })).toEqual([]);
  });
});
