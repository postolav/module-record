import { describe, expect, it } from 'vitest';
import { newPlan, parsePlan, reducer } from '../../src/state/plan';
import { progress } from '../../src/lib/progress';
import { buildDraftText } from '../../src/lib/draft';
import { DRAFT_STATEMENT } from '../../src/lib/copy';
import { course, item, plan, rules } from './fixtures';
import type { Plan } from '../../src/lib/schemas';

describe('plan store', () => {
  it('starts with all 11 first/second-year modules ticked and a 30 ECTS target', () => {
    const p = newPlan();
    expect(p.completedModules).toHaveLength(11);
    expect(p.ectsTarget).toBe(30);
    expect(p.year).toBeNull();
  });
  it('parses a saved plan and rejects bad or foreign data', () => {
    const p = { ...newPlan(), year: '2027-28' };
    expect(parsePlan(JSON.stringify(p))).toEqual(p);
    expect(parsePlan(null)).toBeNull();
    expect(parsePlan('{not json')).toBeNull();
    expect(parsePlan(JSON.stringify({ ...p, version: 2 }))).toBeNull();
    expect(parsePlan(JSON.stringify({ ...p, semester: 'summer' }))).toBeNull();
  });
  it('adds, re-roles, re-periods, swaps, removes and renumbers', () => {
    let s = newPlan();
    s = reducer(s, { type: 'add', code: 'A', role: 'choice', period: 1 });
    s = reducer(s, { type: 'add', code: 'B', role: 'backup', period: 2 });
    s = reducer(s, { type: 'add', code: 'B', role: 'choice', period: 2 });
    expect(s.shortlist.map((x) => [x.code, x.role, x.rank])).toEqual([['A', 'choice', 1], ['B', 'choice', 2]]);
    s = reducer(s, { type: 'setRole', code: 'A', role: 'backup' });
    s = reducer(s, { type: 'setPeriod', code: 'A', period: 4 });
    s = reducer(s, { type: 'swap', a: 'A', b: 'B' });
    expect(s.shortlist.map((x) => [x.code, x.rank, x.role, x.period])).toEqual([['B', 1, 'choice', 2], ['A', 2, 'backup', 4]]);
    expect(reducer(s, { type: 'swap', a: 'A', b: 'Z' })).toBe(s);
    s = reducer(s, { type: 'remove', code: 'B' });
    expect(s.shortlist.map((x) => x.rank)).toEqual([1]);
  });
  it('sets year, semester, target, start and toggles modules', () => {
    let s = newPlan();
    s = reducer(s, { type: 'setYear', year: '2026-27' });
    s = reducer(s, { type: 'setSemester', semester: 'fullYear' });
    s = reducer(s, { type: 'setTarget', value: 24 });
    s = reducer(s, { type: 'start' });
    const code = s.completedModules[0] as string;
    s = reducer(s, { type: 'toggleModule', code });
    expect(s.completedModules).not.toContain(code);
    s = reducer(s, { type: 'toggleModule', code });
    expect(s.completedModules).toContain(code);
    expect(s).toMatchObject({ year: '2026-27', semester: 'fullYear', ectsTarget: 24, started: true });
  });
  it('hydrates and resets', () => {
    const p: Plan = { ...newPlan(), year: '2027-28' };
    expect(reducer(newPlan(), { type: 'hydrate', plan: p })).toBe(p);
    expect(reducer(p, { type: 'reset' }).year).toBeNull();
  });
  it('keeps out-of-semester courses when the semester changes (nothing is deleted)', () => {
    let s: Plan = { ...newPlan(), semester: 'semester1', shortlist: [item('A')] };
    s = reducer(s, { type: 'setSemester', semester: 'semester2' });
    expect(s.shortlist).toHaveLength(1);
  });
});

describe('progress and guards', () => {
  const C = [course('A', { periods: [1] }), course('B', { periods: [1] }), course('D', { periods: [1] })];
  it('blocks at set-up until year and semester are chosen', () => {
    expect(progress(plan({ year: null }), C, rules, '2026-12-20').maxReachable).toBe(1);
    expect(progress(plan({ semester: null }), C, rules, '2026-12-20').complete[1]).toBe(false);
  });
  it('blocks at shortlist until a Choice exists in the semester', () => {
    expect(progress(plan(), C, rules, '2026-12-20').maxReachable).toBe(2);
    expect(progress(plan({ shortlist: [item('A', { role: 'backup' })] }), C, rules, '2026-12-20').maxReachable).toBe(2);
  });
  it('blocks at check while errors remain, and opens the draft once clear', () => {
    const bad = plan({ shortlist: [item('A'), item('B'), item('D')] });
    expect(progress(bad, C, rules, '2026-12-20')).toMatchObject({ maxReachable: 3, errorCount: 1 });
    const closed = plan({ year: '2026-27', shortlist: [item('A')] });
    expect(progress(closed, C, rules, '2026-12-20').maxReachable).toBe(3);
    expect(progress(plan({ shortlist: [item('A')] }), C, rules, '2026-12-20')).toMatchObject({ maxReachable: 4, errorCount: 0 });
  });
});

describe('draft text', () => {
  it('states the draft sentence, capture dates and every course with its source', () => {
    const C = [course('EBC2063', { name: 'Marketing', url: 'https://u/1' }), course('EBC2010', { name: 'Micro', periods: [2], url: 'https://u/2' })];
    const p = plan({ shortlist: [item('EBC2063'), item('EBC2010', { period: 2, role: 'backup' })] });
    const t = buildDraftText(p, C, rules, '2026-09-11');
    expect(t).toContain(DRAFT_STATEMENT);
    expect(t).toContain('Course data captured: 11 September 2026');
    expect(t).toContain('EBC2063 | Marketing | 6.5 ECTS | Period 1 | https://u/1 | captured 11 September 2026');
    expect(t).toMatch(/Backups[\s\S]*EBC2010 \| Micro/);
    expect(t).toContain('Total: 6.5 ECTS of 30 target');
  });
});
