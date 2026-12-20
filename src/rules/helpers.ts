import type { HostCourse, HostRules, Plan, ShortlistItem, Semester } from '../lib/schemas';

/** Lower-case title without bracketed suffixes such as "(IB/IBE)", punctuation collapsed. */
export function normaliseTitle(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function periodsForSemester(rules: HostRules, semester: Semester | null): number[] {
  if (semester === null) return [];
  const wanted = semester === 'semester1' ? [1] : semester === 'semester2' ? [2] : [1, 2];
  return rules.periods.filter((p) => wanted.includes(p.semester)).map((p) => p.n);
}

/** The period a shortlisted course counts in: its only period, or the student's pick. */
export function effectivePeriod(item: ShortlistItem, course: HostCourse): number {
  return course.periods.length > 1 && course.periods.includes(item.period) ? item.period : (course.periods[0] as number);
}

/** A course can be shown for a semester when at least one of its periods falls in it. */
export function courseInSemester(course: HostCourse, rules: HostRules, semester: Semester | null): boolean {
  const allowed = periodsForSemester(rules, semester);
  return course.periods.some((p) => allowed.includes(p));
}

export interface ResolvedItem {
  item: ShortlistItem;
  course: HostCourse;
  period: number;
}

/** Shortlist items joined to course data, with their period; items outside the semester are split off. */
export function resolveShortlist(plan: Plan, courses: HostCourse[], rules: HostRules) {
  const byCode = new Map(courses.map((c) => [c.code, c]));
  const allowed = periodsForSemester(rules, plan.semester);
  const inPlan: ResolvedItem[] = [];
  const outOfSemester: ResolvedItem[] = [];
  for (const item of plan.shortlist) {
    const course = byCode.get(item.code);
    if (!course) continue;
    const period = effectivePeriod(item, course);
    (allowed.includes(period) ? inPlan : outOfSemester).push({ item, course, period });
  }
  return { inPlan, outOfSemester };
}

/** The period a new pick starts in: the first of the course's periods inside the chosen semester. */
export function defaultPeriod(course: HostCourse, allowed: number[]): number {
  return course.periods.find((p) => allowed.includes(p)) ?? (course.periods[0] as number);
}
