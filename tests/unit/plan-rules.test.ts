import { describe, expect, it } from 'vitest';
import { checkPlan, defaultPeriod, resolveShortlist } from '../../src/rules';
import { course, item, plan, rules } from './fixtures';

const C = [
  course('EBC2001', { periods: [1] }),
  course('EBC2002', { periods: [1] }),
  course('EBC2003', { periods: [1] }),
  course('EBC2010', { periods: [2] }),
  course('EBC2020', { periods: [4] }),
  course('EBC2021', { periods: [5] }),
  course('EBC2059', { periods: [1, 4] }),
  course('EBC2100', { periods: [2], name: 'Twin' }),
  course('EBC2101', { periods: [2], name: 'twin (x)' }),
];
const msgs = (p: ReturnType<typeof plan>) => checkPlan(p, C, rules);
const only = (p: ReturnType<typeof plan>, id: string) => msgs(p).filter((m) => m.id === id);

describe('R7 ECTS target', () => {
  it('warns with the gap', () => {
    const p = plan({ shortlist: [item('EBC2001')] });
    expect(only(p, 'R7')[0]?.text).toBe('Plan is 23.5 ECTS below your target (6.5 of 30).');
  });
  it('keeps the plain gap message with four courses', () => {
    const p = plan({
      shortlist: [item('EBC2001'), item('EBC2002'), item('EBC2010', { period: 2 }), item('EBC2100', { period: 2 })],
    });
    const m = only(p, 'R7')[0];
    expect(m?.text).toBe('Plan is 4 ECTS below your target (26 of 30).');
  });
  it('is silent when the target is met', () => {
    const p = plan({ ectsTarget: 13, shortlist: [item('EBC2001'), item('EBC2002')] });
    expect(only(p, 'R7')).toEqual([]);
  });
  it('checks each semester separately for a full year', () => {
    const p = plan({ semester: 'fullYear', ectsTarget: 6.5, shortlist: [item('EBC2001'), item('EBC2020', { period: 4 })] });
    expect(only(p, 'R7')).toEqual([]);
    const q = plan({ semester: 'fullYear', ectsTarget: 6.5, shortlist: [item('EBC2001')] });
    expect(only(q, 'R7').map((m) => m.text)).toEqual(['Semester 2: Plan is 6.5 ECTS below your target (0 of 6.5).']);
  });
  it('checks semester 2 alone', () => {
    const p = plan({ semester: 'semester2', shortlist: [item('EBC2020', { period: 4 })] });
    expect(only(p, 'R7')).toHaveLength(1);
  });
  it('does nothing before a semester is chosen', () => {
    expect(msgs(plan({ semester: null, shortlist: [item('EBC2001')] }))).toEqual([]);
  });
});

describe('R10 duplicates', () => {
  it('warns when two Choices share a normalised title', () => {
    const p = plan({ shortlist: [item('EBC2100', { period: 2 }), item('EBC2101', { period: 2 })] });
    expect(only(p, 'R10')[0]).toMatchObject({ level: 'warning', codes: ['EBC2100', 'EBC2101'] });
  });
  it('is silent for a Choice and a Backup with the same title', () => {
    const p = plan({ shortlist: [item('EBC2100', { period: 2 }), item('EBC2101', { period: 2, role: 'backup' })] });
    expect(only(p, 'R10')).toEqual([]);
  });
});

describe('periods and ordering', () => {
  it('uses the chosen period for multi-period courses, falling back to the first', () => {
    const picked = plan({ shortlist: [item('EBC2059', { period: 4 })], semester: 'semester2' });
    expect(resolveShortlist(picked, C, rules).inPlan.map((r) => r.period)).toEqual([4]);
    const bad = plan({ shortlist: [item('EBC2059', { period: 2 })] });
    expect(resolveShortlist(bad, C, rules).inPlan.map((r) => r.period)).toEqual([1]);
  });
  it('moves courses outside the chosen semester out of the checks', () => {
    const p = plan({ shortlist: [item('EBC2020', { period: 4 }), item('EBC2999')] });
    const r = resolveShortlist(p, C, rules);
    expect(r.inPlan).toEqual([]);
    expect(r.outOfSemester.map((x) => x.course.code)).toEqual(['EBC2020']);
  });
  it('lists warnings before notes', () => {
    const p = plan({ shortlist: [item('EBC2100', { period: 2 }), item('EBC2101', { period: 2 })] });
    const levels = msgs(p).map((m) => m.level);
    expect(levels).toEqual(['warning', 'warning']);
    expect([...levels].sort()).toEqual(levels);
  });
  it('never uses approval or match wording', () => {
    const p = plan({ shortlist: [item('EBC2001'), item('EBC2002'), item('EBC2003')] });
    expect(msgs(p).map((m) => m.text).join(' ')).not.toMatch(/approved|match|equivalent/i);
  });
});

describe('defaultPeriod', () => {
  it('takes the first period inside the semester, or the first period at all', () => {
    expect(defaultPeriod(course('X', { periods: [1, 4] }), [4, 5])).toBe(4);
    expect(defaultPeriod(course('X', { periods: [1] }), [4, 5])).toBe(1);
  });
});
