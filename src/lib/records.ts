import { z } from 'zod';

/** Stored as `homeCode` when a course counted towards a whole mobility window, not one Trinity module. */
export const MOBILITY_WINDOW = 'mobilityWindow';

/** One past student's outcome for one Maastricht course. No name or contact detail is ever asked for. */
export const recordSchema = z.object({
  id: z.string().min(1),
  /** Academic year of that student's exchange, e.g. "2025-26". */
  cohort: z.string().regex(/^\d{4}-\d{2}$/),
  hostCode: z.string().min(1),
  /** A Trinity module code, or MOBILITY_WINDOW. */
  homeCode: z.string().min(1),
  outcome: z.enum(['counted', 'notCounted', 'pending']),
});
export type DecisionRecord = z.infer<typeof recordSchema>;
export type Outcome = DecisionRecord['outcome'];

export const OUTCOME_LABEL: Record<Outcome, string> = {
  counted: 'Counted',
  notCounted: 'Did not count',
  pending: 'Still waiting',
};

/** What the course was meant to count towards, worded to follow an outcome label. */
export function replacedText(homeCode: string, modules: { code: string; name: string }[]): string {
  if (homeCode === MOBILITY_WINDOW) return 'as part of a mobility window';
  return `in place of ${modules.find((m) => m.code === homeCode)?.name ?? homeCode}`;
}

/** Reads rows from the database. Anything that does not fit the schema is dropped. */
export function parseRecords(rows: unknown): DecisionRecord[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((r) => {
    const res = recordSchema.safeParse(r);
    return res.success ? [res.data] : [];
  });
}

export interface Support {
  counted: number;
  /** Records with a decision. Pending ones are left out. */
  decided: number;
}

/**
 * Outcomes for one course, where it replaced one of the student's own Trinity modules
 * or was part of a mobility window. Window records count for every student.
 */
export function supportFor(hostCode: string, records: DecisionRecord[], homeCodes: string[]): Support {
  const applies = (r: DecisionRecord) => r.homeCode === MOBILITY_WINDOW || homeCodes.includes(r.homeCode);
  const decided = records.filter((r) => r.hostCode === hostCode && r.outcome !== 'pending' && applies(r));
  return { counted: decided.filter((r) => r.outcome === 'counted').length, decided: decided.length };
}

/** Smoothed share, so 1 of 1 does not outrank 9 of 10. */
const strength = (x: Support) => (x.counted + 1) / (x.decided + 2);

export interface Ranked<T> {
  course: T;
  support: Support;
}

/**
 * Splits courses into those that counted for at least one past student (strongest first) and the rest.
 * In the rest, courses without records keep their order and courses that never counted go last.
 */
export function rankByRecords<T extends { code: string }>(courses: T[], records: DecisionRecord[], homeCodes: string[]) {
  const all = courses.map((course): Ranked<T> => ({ course, support: supportFor(course.code, records, homeCodes) }));
  return {
    backed: all
      .filter((r) => r.support.counted > 0)
      .sort((a, b) => strength(b.support) - strength(a.support) || b.support.decided - a.support.decided),
    rest: [...all.filter((r) => r.support.decided === 0), ...all.filter((r) => r.support.decided > 0 && r.support.counted === 0)],
  };
}
