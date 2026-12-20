import { daysBetween, formatDate, startYear } from '../lib/dates';
import type { HostCourse, HostRules, Plan } from '../lib/schemas';
import { normaliseTitle, periodsForSemester, resolveShortlist } from './helpers';
import type { Level, RuleMessage } from './types';

export interface PeriodDeadline {
  period: number;
  deadline: string;
  /** Whole days from today to the deadline; negative once passed. */
  daysLeft: number;
  /**
   * closed: exchange year is the data year and the deadline has passed.
   * open: exchange year is the data year and the deadline has not passed.
   * reference: any other exchange year, so these dates are shown for reference only.
   */
  state: 'closed' | 'open' | 'reference';
}

export function isLaterYear(plan: Plan, rules: HostRules): boolean {
  return plan.year !== null && startYear(plan.year) > startYear(rules.dataYear);
}

/** Deadline status for each period that holds at least one Choice. */
export function periodDeadlines(plan: Plan, courses: HostCourse[], rules: HostRules, today: string): PeriodDeadline[] {
  const { inPlan } = resolveShortlist(plan, courses, rules);
  const used = new Set(inPlan.filter((r) => r.item.role === 'choice').map((r) => r.period));
  const same = plan.year === rules.dataYear;
  return rules.periods
    .filter((p) => used.has(p.n))
    .sort((a, b) => a.n - b.n)
    .map((p) => {
      const daysLeft = daysBetween(today, p.registrationDeadline);
      const state: PeriodDeadline['state'] = !same ? 'reference' : daysLeft < 0 ? 'closed' : 'open';
      return { period: p.n, deadline: p.registrationDeadline, daysLeft, state };
    });
}

const ORDER: Record<Level, number> = { error: 0, warning: 1, info: 2 };

/** R6–R10 and R8b. `today` is a local YYYY-MM-DD string. */
export function checkPlan(plan: Plan, courses: HostCourse[], rules: HostRules, today: string): RuleMessage[] {
  const out: RuleMessage[] = [];
  const guide = rules.source;
  const { inPlan } = resolveShortlist(plan, courses, rules);
  const choices = inPlan.filter((r) => r.item.role === 'choice');

  // R6: at most N Choices per period
  for (const n of [...new Set(choices.map((c) => c.period))].sort((a, b) => a - b)) {
    const here = choices.filter((c) => c.period === n);
    if (here.length > rules.maxCoursesPerPeriod) {
      out.push({
        id: 'R6',
        level: 'error',
        text: `Period ${n} has ${here.length} courses. SBE allows at most ${rules.maxCoursesPerPeriod} per period.`,
        source: guide,
        period: n,
        codes: here.map((c) => c.course.code),
      });
    }
  }

  // R7: ECTS against the target, per semester in play
  const semesters = plan.semester === 'fullYear' ? [1, 2] : plan.semester === 'semester1' ? [1] : plan.semester === 'semester2' ? [2] : [];
  for (const s of semesters) {
    const periods = periodsForSemester(rules, s === 1 ? 'semester1' : 'semester2');
    const here = choices.filter((c) => periods.includes(c.period));
    const total = here.reduce((sum, c) => sum + c.course.ects, 0);
    if (total < plan.ectsTarget) {
      const gap = plan.ectsTarget - total;
      const label = plan.semester === 'fullYear' ? `Semester ${s}: ` : '';
      let text = `${label}Plan is ${gap} ECTS below your target (${total} of ${plan.ectsTarget}).`;
      if (here.length >= rules.fullSemesterCourses) {
        text += ` SBE's full semester is ${rules.fullSemesterNorm}. The skills training is not in this course list, so ask your coordinator how it counts.`;
      }
      out.push({ id: 'R7', level: 'warning', text, source: guide });
    }
  }

  // R8 / R8b / R9: registration deadlines
  if (isLaterYear(plan, rules)) {
    out.push({
      id: 'R8b',
      level: 'info',
      text: `These are ${rules.dataYear} dates, shown for reference. The ${plan.year} dates are not yet published.`,
      source: guide,
    });
  }
  for (const d of periodDeadlines(plan, courses, rules, today)) {
    if (d.state === 'closed') {
      out.push({
        id: 'R8',
        level: 'error',
        text: `Registration for Period ${d.period} closed on ${formatDate(d.deadline)}.`,
        source: guide,
        period: d.period,
      });
    } else if (d.state === 'open' && d.daysLeft <= rules.deadlineWarningDays) {
      const when = d.daysLeft === 0 ? 'today' : d.daysLeft === 1 ? '1 day' : `${d.daysLeft} days`;
      out.push({
        id: 'R9',
        level: 'warning',
        text: `Register for Period ${d.period} by ${formatDate(d.deadline)} (${when}).`,
        source: guide,
        period: d.period,
      });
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
