import type { HomeModule, HostCourse, HostRules, Plan } from './schemas';
import { resolveShortlist } from '../rules';

export const STEPS = [
  { n: 0, path: '/' },
  { n: 1, path: '/setup/' },
  { n: 2, path: '/shortlist/' },
  { n: 3, path: '/draft/' },
] as const;

/** Whether a Trinity module runs in the semester(s) the student is away. */
export function homeInSemester(m: HomeModule, semester: Plan['semester']): boolean {
  if (semester === null) return false;
  return semester === 'fullYear' || m.term === 'full year' || m.term.replace(' ', '') === semester;
}

/** The student's Trinity picks, in the order they were added. Picks from another semester are kept in the plan but left out here. */
export function homePicks(plan: Plan, modules: HomeModule[]): HomeModule[] {
  const byCode = new Map(modules.map((m) => [m.code, m]));
  return plan.homeModules.flatMap((c) => byCode.get(c) ?? []).filter((m) => homeInSemester(m, plan.semester));
}

export interface Progress {
  /** Furthest step the student may open. */
  maxReachable: 1 | 2 | 3;
}

export function progress(plan: Plan, modules: HomeModule[], courses: HostCourse[], rules: HostRules): Progress {
  if (plan.semester === null || homePicks(plan, modules).length === 0) return { maxReachable: 1 };
  const hasChoice = resolveShortlist(plan, courses, rules).inPlan.some((r) => r.item.role === 'choice');
  return { maxReachable: hasChoice ? 3 : 2 };
}
