import { describe, expect, it } from 'vitest';
import { newPlan, parsePlan, reducer } from '../../src/state/plan';
import { homePicks, progress } from '../../src/lib/progress';
import { buildDraftText } from '../../src/lib/draft';
import { DRAFT_STATEMENT } from '../../src/lib/copy';
import { course, homeModule, item, plan, rules } from './fixtures';
import type { Plan } from '../../src/lib/schemas';

describe('plan store', () => {
  it('starts with no modules picked and a 30 ECTS target', () => {
    const p = newPlan();
    expect(p.homeModules).toEqual([]);
    expect(p.ectsTarget).toBe(30);
    expect(p.semester).toBeNull();
  });
  it('parses a saved plan and rejects bad or foreign data', () => {
    const p = { ...newPlan(), semester: 'semester1' as const };
    expect(parsePlan(JSON.stringify(p))).toEqual(p);
    expect(parsePlan(null)).toBeNull();
    expect(parsePlan('{not json')).toBeNull();
    expect(parsePlan(JSON.stringify({ ...p, version: 2 }))).toBeNull();
    expect(parsePlan(JSON.stringify({ ...p, semester: 'summer' }))).toBeNull();
  });
  it('loads a plan saved before Trinity picks existed', () => {
    const { homeModules: _, ...old } = { ...newPlan(),  completedModules: ['BUU22580'], year: '2027-28' };
    expect(parsePlan(JSON.stringify(old))).toEqual(newPlan());
  });
  it('adds, re-roles, re-periods, removes and renumbers', () => {
    let s = newPlan();
    s = reducer(s, { type: 'add', code: 'A', role: 'choice', period: 1 });
    s = reducer(s, { type: 'add', code: 'B', role: 'backup', period: 2 });
    s = reducer(s, { type: 'add', code: 'B', role: 'choice', period: 2 });
    expect(s.shortlist.map((x) => [x.code, x.role, x.rank])).toEqual([['A', 'choice', 1], ['B', 'choice', 2]]);
    s = reducer(s, { type: 'setRole', code: 'A', role: 'backup' });
    s = reducer(s, { type: 'setPeriod', code: 'A', period: 4 });
    expect(s.shortlist[0]).toMatchObject({ code: 'A', role: 'backup', period: 4 });
    s = reducer(s, { type: 'remove', code: 'A' });
    expect(s.shortlist.map((x) => x.rank)).toEqual([1]);
  });
  it('sets semester, target, start and toggles modules', () => {
    let s = newPlan();
    s = reducer(s, { type: 'setSemester', semester: 'fullYear' });
    s = reducer(s, { type: 'setTarget', value: 24 });
    s = reducer(s, { type: 'start' });
    s = reducer(s, { type: 'toggleHome', code: 'T1' });
    s = reducer(s, { type: 'toggleHome', code: 'T2' });
    expect(s.homeModules).toEqual(['T1', 'T2']);
    s = reducer(s, { type: 'toggleHome', code: 'T1' });
    expect(s.homeModules).toEqual(['T2']);
    expect(s).toMatchObject({ semester: 'fullYear', ectsTarget: 24, started: true });
  });
  it('hydrates and resets', () => {
    const p: Plan = { ...newPlan(), semester: 'semester2' };
    expect(reducer(newPlan(), { type: 'hydrate', plan: p })).toBe(p);
    expect(reducer(p, { type: 'reset' }).semester).toBeNull();
  });
  it('keeps out-of-semester courses when the semester changes (nothing is deleted)', () => {
    let s: Plan = { ...newPlan(), semester: 'semester1', shortlist: [item('A')] };
    s = reducer(s, { type: 'setSemester', semester: 'semester2' });
    expect(s.shortlist).toHaveLength(1);
  });
});

describe('progress and guards', () => {
  const C = [course('A', { periods: [1] }), course('B', { periods: [1] }), course('D', { periods: [1] })];
  const H = [homeModule('T1'), homeModule('T2', { term: 'semester 2' }), homeModule('T3', { term: 'full year' })];
  const at = (over: Partial<Plan> = {}) => progress(plan(over), H, C, rules);

  it('keeps picks from another semester but leaves them out', () => {
    const p = plan({ homeModules: ['T2', 'T1', 'T3', 'gone'] });
    expect(homePicks(p, H).map((m) => m.code)).toEqual(['T1', 'T3']);
    expect(homePicks({ ...p, semester: 'fullYear' }, H).map((m) => m.code)).toEqual(['T2', 'T1', 'T3']);
    expect(homePicks({ ...p, semester: null }, H)).toEqual([]);
  });
  it('blocks step 1 until a semester and a Trinity module are chosen', () => {
    expect(at({ semester: null }).maxReachable).toBe(1);
    expect(at({ homeModules: [] }).maxReachable).toBe(1);
    expect(at({ homeModules: ['T2'] }).maxReachable).toBe(1);
  });
  it('blocks step 2 until there is a first choice in the semester', () => {
    expect(at().maxReachable).toBe(2);
    expect(at({ shortlist: [item('A', { role: 'backup' })] }).maxReachable).toBe(2);
    expect(at({ shortlist: [item('A'), item('B'), item('D')] })).toEqual({ maxReachable: 3 });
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
    expect(t).not.toContain('Trinity modules');
    expect(buildDraftText(p, C, rules, '2026-09-11', [homeModule('T1', { name: 'Tax' })])).toContain('Trinity modules I would take at home\nT1 | Tax | 5 ECTS');
  });
});
