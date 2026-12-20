import type { HostCourse, HostRules } from '../lib/schemas';
import { normaliseTitle } from './helpers';
import type { RuleMessage } from './types';

/** R1–R5. Never returns an approval or a match state. */
export function courseWarnings(course: HostCourse, allCourses: HostCourse[], rules: HostRules): RuleMessage[] {
  const out: RuleMessage[] = [];
  const guide = rules.source;
  const list = rules.courseListSource;

  if (course.code.startsWith('EBC1')) {
    out.push({
      id: 'R1',
      level: 'warning',
      text: `First-year course. SBE expects exchange students to take ${rules.levelExpectation}.`,
      source: guide,
    });
  }
  if (course.code.startsWith('BENC')) {
    out.push({
      id: 'R2',
      level: 'info',
      text: `Business Engineering course (${course.ects} ECTS).`,
      source: guide,
    });
  }
  const title = normaliseTitle(course.name);
  const same = allCourses.filter((c) => c.code !== course.code && normaliseTitle(c.name) === title).map((c) => c.code);
  if (same.length > 0) {
    out.push({
      id: 'R3',
      level: 'warning',
      text: `Same title as ${same.join(', ')}. Content and credits may differ.`,
      source: list,
      codes: same,
    });
  }
  if (course.learningOutcomes.length === 0) {
    out.push({ id: 'R4', level: 'info', text: 'No learning outcomes published by SBE.', source: list });
  }
  if (course.periods.length > 1) {
    out.push({
      id: 'R5',
      level: 'info',
      text: `Runs in more than one period (${course.periods.join(', ')}). Choose which one.`,
      source: list,
    });
  }
  return out;
}
