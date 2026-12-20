import { describe, expect, it } from 'vitest';
import { checkPlan, periodDeadlines } from '../../src/rules';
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
const msgs = (p: ReturnType<typeof plan>, today = '2026-12-20') => checkPlan(p, C, rules, today);
const only = (p: ReturnType<typeof plan>, id: string, today?: string) => msgs(p, today).filter((m) => m.id === id);

describe('R6 courses per period', () => {
  it('errors on three Choices in one period', () => {
    const p = plan({ shortlist: [item('EBC2001'), item('EBC2002'), item('EBC2003')] });
    const [m] = only(p, 'R6');
    expect(m).toMatchObject({ level: 'error', period: 1, codes: ['EBC2001', 'EBC2002', 'EBC2003'] });
  });
  it('allows two, and ignores Backups', () => {
    const p = plan({ shortlist: [item('EBC2001'), item('EBC2002'), item('EBC2003', { role: 'backup' })] });
    expect(only(p, 'R6')).toEqual([]);
  });
});

describe('R7 ECTS target', () => {
  it('warns with the gap', () => {
    const p = plan({ shortlist: [item('EBC2001')] });
    expect(only(p, 'R7')[0]?.text).toBe('Plan is 23.5 ECTS below your target (6.5 of 30).');
  });
  it('adds the skills-training note once the semester has four courses', () => {
    const p = plan({
      shortlist: [item('EBC2001'), item('EBC2002'), item('EBC2010', { period: 2 }), item('EBC2100', { period: 2 })],
    });
    const m = only(p, 'R7')[0];
    expect(m?.text).toContain('4 ECTS below');
    expect(m?.text).toContain('skills training');
    expect(m?.text).toContain(rules.fullSemesterNorm);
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
    expect(msgs(plan({ semester: null, year: null, shortlist: [item('EBC2001')] }))).toEqual([]);
  });
});

describe('R8 / R8b / R9 deadlines', () => {
  const p1 = (over = {}) => plan({ year: '2026-27', shortlist: [item('EBC2001')], ...over });
  it('R8: errors once the deadline has passed in the data year', () => {
    const [m] = only(p1(), 'R8', '2026-12-20');
    expect(m).toMatchObject({ level: 'error', period: 1, text: 'Registration for Period 1 closed on 15 July 2026.' });
  });
  it('the deadline day itself is still open and warns "today"', () => {
    expect(only(p1(), 'R8', '2026-07-15')).toEqual([]);
    expect(only(p1(), 'R9', '2026-07-15')[0]?.text).toBe('Register for Period 1 by 15 July 2026 (today).');
  });
  it('the day after the deadline is closed', () => {
    expect(only(p1(), 'R8', '2026-07-16')).toHaveLength(1);
  });
  it('R9: warns within 14 days, with singular and plural days', () => {
    expect(only(p1(), 'R9', '2026-07-14')[0]?.text).toContain('(1 day)');
    expect(only(p1(), 'R9', '2026-07-01')[0]?.text).toContain('(14 days)');
    expect(only(p1(), 'R9', '2026-06-30')).toEqual([]);
  });
  it('R8b: later year shows reference dates, never R8 or R9', () => {
    const p = plan({ year: '2027-28', shortlist: [item('EBC2001')] });
    const all = msgs(p, '2026-07-10');
    expect(all.find((m) => m.id === 'R8b')).toMatchObject({ level: 'info' });
    expect(all.find((m) => m.id === 'R8b')?.text).toContain('2026-27 dates');
    expect(all.some((m) => m.id === 'R8' || m.id === 'R9')).toBe(false);
  });
  it('earlier year than the data is neither reference nor closed', () => {
    const p = plan({ year: '2025-26', shortlist: [item('EBC2001')] });
    expect(msgs(p).some((m) => ['R8', 'R8b', 'R9'].includes(m.id))).toBe(false);
  });
  it('ignores Backups and courses outside the semester', () => {
    const p = p1({ shortlist: [item('EBC2001', { role: 'backup' }), item('EBC2020', { period: 4 })] });
    expect(only(p, 'R8')).toEqual([]);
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
    expect(periodDeadlines(picked, C, rules, '2026-12-20').map((d) => d.period)).toEqual([4]);
    const bad = plan({ shortlist: [item('EBC2059', { period: 2 })] });
    expect(periodDeadlines(bad, C, rules, '2026-12-20').map((d) => d.period)).toEqual([1]);
  });
  it('moves courses outside the chosen semester out of the checks', () => {
    const p = plan({ shortlist: [item('EBC2020', { period: 4 }), item('EBC2999')] });
    expect(periodDeadlines(p, C, rules, '2026-12-20')).toEqual([]);
  });
  it('reports days left and state per period', () => {
    const p = plan({ year: '2026-27', shortlist: [item('EBC2001'), item('EBC2010', { period: 2 })] });
    expect(periodDeadlines(p, C, rules, '2026-08-01')).toEqual([
      { period: 1, deadline: '2026-07-15', daysLeft: -17, state: 'closed' },
      { period: 2, deadline: '2026-09-13', daysLeft: 43, state: 'open' },
    ]);
  });
  it('sorts errors, then warnings, then info', () => {
    const p = plan({
      year: '2026-27',
      shortlist: [item('EBC2001'), item('EBC2002'), item('EBC2003')],
    });
    const levels = msgs(p).map((m) => m.level);
    expect(levels).toEqual([...levels].sort((a, b) => ['error', 'warning', 'info'].indexOf(a) - ['error', 'warning', 'info'].indexOf(b)));
    expect(levels[0]).toBe('error');
  });
  it('never uses approval or match wording', () => {
    const p = plan({ year: '2026-27', shortlist: [item('EBC2001'), item('EBC2002'), item('EBC2003')] });
    expect(msgs(p).map((m) => m.text).join(' ')).not.toMatch(/approved|match|equivalent/i);
  });
});
