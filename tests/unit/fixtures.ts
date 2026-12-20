import rulesJson from '../../src/data/generated/host_rules.json';
import type { HomeModule, HostCourse, HostRules, Plan, ShortlistItem } from '../../src/lib/schemas';

export const rules = rulesJson as HostRules;

export function course(code: string, over: Partial<HostCourse> = {}): HostCourse {
  return {
    code,
    name: `Course ${code}`,
    ects: code.startsWith('BENC') ? 5 : 6.5,
    eqfLevel: 6,
    description: 'About the course.',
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
    semester: 'semester1',
    ectsTarget: 30,
    homeModules: ['T1'],
    shortlist: [],
    notes: '',
    started: true,
    ...over,
  };
}

export function homeModule(code: string, over: Partial<HomeModule> = {}): HomeModule {
  return {
    code, name: code, ects: 5, eqfLevel: 6, description: 'About the module.', learningOutcomes: ['x'], term: 'semester 1', assessment: [], workload: 'notPublished',
    url: 'https://example.org', capturedAt: '2026-12-20', yearOfStudy: 3, ...over,
  };
}
