import rulesJson from '../../src/data/generated/host_rules.json';
import type { HostCourse, HostRules, Plan, ShortlistItem } from '../../src/lib/schemas';

export const rules = rulesJson as HostRules;

export function course(code: string, over: Partial<HostCourse> = {}): HostCourse {
  return {
    code,
    name: `Course ${code}`,
    ects: code.startsWith('BENC') ? 5 : 6.5,
    eqfLevel: 6,
    learningOutcomes: ['Something'],
    language: ['en'],
    periods: [1],
    exchangeEligible: true,
    assessment: [],
    workload: 'notPublished',
    url: 'https://example.org/x',
    capturedAt: '2026-09-11',
    ...over,
  };
}

export function item(code: string, over: Partial<ShortlistItem> = {}): ShortlistItem {
  return { code, role: 'choice', rank: 1, period: 1, ...over };
}

export function plan(over: Partial<Plan> = {}): Plan {
  return {
    version: 1,
    year: '2027-28',
    semester: 'semester1',
    ectsTarget: 30,
    completedModules: [],
    shortlist: [],
    notes: '',
    started: true,
    ...over,
  };
}
