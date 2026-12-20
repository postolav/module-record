import type { HostCourse, HostRules, Plan } from '../lib/schemas';
import { normaliseTitle, periodsForSemester, resolveShortlist } from './helpers';
import type { Level, RuleMessage } from './types';

const ORDER: Record<Level, number> = { warning: 0, info: 1 };

/** R7 and R10. */
export function checkPlan(plan: Plan, courses: HostCourse[], rules: HostRules): RuleMessage[] {
  const out: RuleMessage[] = [];
  const guide = rules.source;
  const { inPlan } = resolveShortlist(plan, courses, rules);
  const choices = inPlan.filter((r) => r.item.role === 'choice');

  // R7: ECTS against the target, per semester in play
  const semesters = plan.semester === 'fullYear' ? [1, 2] : plan.semester === 'semester1' ? [1] : plan.semester === 'semester2' ? [2] : [];
  for (const s of semesters) {
    const periods = periodsForSemester(rules, s === 1 ? 'semester1' : 'semester2');
    const here = choices.filter((c) => periods.includes(c.period));
    const total = here.reduce((sum, c) => sum + c.course.ects, 0);
    if (total < plan.ectsTarget) {
      const gap = plan.ectsTarget - total;
      const label = plan.semester === 'fullYear' ? `Semester ${s}: ` : '';
      out.push({ id: 'R7', level: 'warning', text: `${label}Plan is ${gap} ECTS below your target (${total} of ${plan.ectsTarget}).`, source: guide });
    }
  }

  // R10: duplicate titles among Choices
  const byTitle = new Map<string, string[]>();
  for (const c of choices) {
    const t = normaliseTitle(c.course.name);
    byTitle.set(t, [...(byTitle.get(t) ?? []), c.course.code]);
  }
  for (const codes of byTitle.values()) {
    if (codes.length > 1) {
      out.push({
        id: 'R10',
        level: 'warning',
        text: `Likely duplicate courses: ${codes.join(' and ')} share a title.`,
        source: rules.courseListSource,
        codes,
      });
    }
  }

  return out.sort((a, b) => ORDER[a.level] - ORDER[b.level]);
}
