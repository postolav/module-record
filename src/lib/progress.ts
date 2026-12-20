import type { HostCourse, HostRules, Plan } from './schemas';
import { checkPlan, resolveShortlist } from '../rules';

export const STEPS = [
  { n: 0, label: 'Start', path: '/' },
  { n: 1, label: 'Set up', path: '/setup/' },
  { n: 2, label: 'Shortlist', path: '/shortlist/' },
  { n: 3, label: 'Check', path: '/check/' },
  { n: 4, label: 'Draft', path: '/draft/' },
] as const;

export interface Progress {
  /** complete[n] says whether step n's exit condition is met (1–3 matter). */
  complete: Record<1 | 2 | 3, boolean>;
  /** Furthest step the student may open. */
  maxReachable: 1 | 2 | 3 | 4;
  errorCount: number;
}

export function progress(plan: Plan, courses: HostCourse[], rules: HostRules, today: string): Progress {
  const c1 = plan.year !== null && plan.semester !== null;
  const choices = c1 ? resolveShortlist(plan, courses, rules).inPlan.filter((r) => r.item.role === 'choice') : [];
  const c2 = c1 && choices.length > 0;
  const errorCount = c2 ? checkPlan(plan, courses, rules, today).filter((m) => m.level === 'error').length : 0;
  const c3 = c2 && errorCount === 0;
  const maxReachable = !c1 ? 1 : !c2 ? 2 : !c3 ? 3 : 4;
  return { complete: { 1: c1, 2: c2, 3: c3 }, maxReachable, errorCount };
}
