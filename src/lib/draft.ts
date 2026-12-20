import type { HomeModule, HostCourse, HostRules, Plan } from './schemas';
import { formatDate } from './dates';
import { SEMESTER_LABEL } from './labels';
import { DRAFT_STATEMENT } from './copy';
import { periodsForSemester, resolveShortlist, type ResolvedItem } from '../rules';

export interface DraftModel {
  choices: ResolvedItem[];
  backups: ResolvedItem[];
}

export function draftModel(plan: Plan, courses: HostCourse[], rules: HostRules): DraftModel {
  const { inPlan } = resolveShortlist(plan, courses, rules);
  const order = (a: ResolvedItem, b: ResolvedItem) => a.period - b.period || a.item.rank - b.item.rank;
  return {
    choices: inPlan.filter((r) => r.item.role === 'choice').sort(order),
    backups: inPlan.filter((r) => r.item.role === 'backup').sort(order),
  };
}

export function ectsTotals(plan: Plan, model: DraftModel, rules: HostRules) {
  const sems = plan.semester === 'fullYear' ? (['semester1', 'semester2'] as const) : plan.semester ? ([plan.semester] as const) : [];
  return sems.map((s) => {
    const periods = periodsForSemester(rules, s);
    const total = model.choices.filter((c) => periods.includes(c.period)).reduce((sum, c) => sum + c.course.ects, 0);
    return { semester: s, total, target: plan.ectsTarget };
  });
}

const line = (r: ResolvedItem) =>
  `${r.course.code} | ${r.course.name} | ${r.course.ects} ECTS | Period ${r.period} | ${r.course.url} | captured ${formatDate(r.course.capturedAt)}`;

/** Plain text for "Copy as text". `courseDataCapturedAt` is the capture date of the course data (YYYY-MM-DD). */
export function buildDraftText(plan: Plan, courses: HostCourse[], rules: HostRules, courseDataCapturedAt: string, replacing: HomeModule[] = []): string {
  const model = draftModel(plan, courses, rules);
  const totals = ectsTotals(plan, model, rules);
  const out: string[] = [
    'Module Record: draft Learning Agreement',
    `Exchange: ${rules.host}, ${plan.semester ? SEMESTER_LABEL[plan.semester] : ''}`,
    `Course data captured: ${formatDate(courseDataCapturedAt)} (${rules.courseListSource})`,
    `Registration rules captured: ${formatDate(rules.capturedAt)} (${rules.source})`,
    '',
    ...(replacing.length > 0
      ? ['Trinity modules I would take at home', ...replacing.map((m) => `${m.code} | ${m.name} | ${m.ects} ECTS`), '']
      : []),
    'Choices',
    ...model.choices.map(line),
    ...totals.map((t) =>
      totals.length > 1
        ? `${SEMESTER_LABEL[t.semester]} total: ${t.total} ECTS of ${t.target} target`
        : `Total: ${t.total} ECTS of ${t.target} target`,
    ),
  ];
  if (model.backups.length > 0) out.push('', 'Backups', ...model.backups.map(line));
  out.push('', DRAFT_STATEMENT);
  return out.join('\n');
}
