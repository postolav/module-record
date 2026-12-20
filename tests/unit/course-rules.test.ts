import { describe, expect, it } from 'vitest';
import { courseWarnings } from '../../src/rules';
import { course, rules } from './fixtures';

const ids = (c: ReturnType<typeof course>, all = [c]) => courseWarnings(c, all, rules).map((m) => m.id);

describe('courseWarnings', () => {
  it('returns nothing for an ordinary course', () => {
    expect(ids(course('EBC2063'))).toEqual([]);
  });
  it('R1 warns on first-year EBC1 courses and cites the guide', () => {
    const [m] = courseWarnings(course('EBC1017'), [], rules);
    expect(m).toMatchObject({ id: 'R1', level: 'warning', source: rules.source });
    expect(m?.text).toContain(rules.levelExpectation);
  });
  it('R2 flags BENC courses as info with their ECTS', () => {
    const [m] = courseWarnings(course('BENC2009'), [], rules);
    expect(m).toMatchObject({ id: 'R2', level: 'info' });
    expect(m?.text).toContain('5 ECTS');
  });
  it('R3 lists other courses with the same title, ignoring case and bracketed suffixes', () => {
    const a = course('EBC2080', { name: 'Behavioural Economics (IB/IBE)' });
    const b = course('EBC2094', { name: 'Behavioural  economics' });
    const c = course('EBC2001', { name: 'Macro' });
    const m = courseWarnings(a, [a, b, c], rules).find((x) => x.id === 'R3');
    expect(m).toMatchObject({ level: 'warning', codes: ['EBC2094'], source: rules.courseListSource });
  });
  it('R3 does not fire for a unique title', () => {
    const a = course('EBC2001', { name: 'Macro' });
    expect(ids(a, [a, course('EBC2002', { name: 'Micro' })])).toEqual([]);
  });
  it('R4 notes missing learning outcomes', () => {
    expect(ids(course('EBC2030', { learningOutcomes: [] }))).toEqual(['R4']);
  });
  it('R5 notes multi-period courses', () => {
    const m = courseWarnings(course('EBC2059', { periods: [1, 4] }), [], rules)[0];
    expect(m).toMatchObject({ id: 'R5', level: 'info' });
    expect(m?.text).toContain('1, 4');
  });
  it('never produces approval or match wording', () => {
    const c = course('EBC1017', { periods: [1, 4], learningOutcomes: [] });
    const all = courseWarnings(c, [c, course('X', { name: c.name })], rules).map((m) => m.text).join(' ');
    expect(all).not.toMatch(/approved|match|equivalent/i);
  });
});
