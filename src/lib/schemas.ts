import { z } from 'zod';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD');
export const NOT_PUBLISHED = 'notPublished' as const;

export const hostCourseSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  ects: z.number().positive(),
  eqfLevel: z.number(),
  learningOutcomes: z.array(z.string()),
  language: z.array(z.string()),
  periods: z.array(z.number().int()).min(1),
  exchangeEligible: z.boolean(),
  assessment: z.array(
    z.object({ label: z.string(), weight: z.union([z.number(), z.literal(NOT_PUBLISHED)]) }),
  ),
  workload: z.literal(NOT_PUBLISHED),
  url: z.string().url(),
  capturedAt: isoDate,
});
export type HostCourse = z.infer<typeof hostCourseSchema>;

export const homeModuleSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  ects: z.number().positive(),
  eqfLevel: z.number(),
  learningOutcomes: z.array(z.string()),
  term: z.enum(['semester 1', 'semester 2', 'full year']),
  assessment: z.array(z.object({ label: z.string(), weight: z.number() })),
  workload: z.union([
    z.literal(NOT_PUBLISHED),
    z.array(z.object({ hours: z.number(), category: z.string() })),
  ]),
  url: z.string().url(),
  capturedAt: isoDate,
  /** 1 = Junior Freshman, 2 = Senior Freshman, 3 = Junior Sophister (from the URL path). */
  yearOfStudy: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});
export type HomeModule = z.infer<typeof homeModuleSchema>;

export const hostRulesSchema = z.object({
  host: z.string(),
  dataYear: z.string().regex(/^\d{4}-\d{2}$/),
  registrationOpens: isoDate,
  periods: z
    .array(
      z.object({
        n: z.number().int(),
        semester: z.union([z.literal(1), z.literal(2)]),
        teachingStart: isoDate,
        teachingEnd: isoDate,
        registrationDeadline: isoDate,
      }),
    )
    .min(1),
  maxCoursesPerPeriod: z.number().int().positive(),
  fullSemesterCourses: z.number().int().positive(),
  fullSemesterNorm: z.string(),
  levelExpectation: z.string(),
  deadlineWarningDays: z.number().int().positive(),
  source: z.string(),
  courseListSource: z.string(),
  capturedAt: isoDate,
});
export type HostRules = z.infer<typeof hostRulesSchema>;

export type Semester = 'semester1' | 'semester2' | 'fullYear';
export type Role = 'choice' | 'backup';

export interface ShortlistItem {
  code: string;
  role: Role;
  rank: number;
  /** Which period the student plans to take a multi-period course in. */
  period: number;
}

export interface Plan {
  version: 1;
  /** Academic year of the exchange, e.g. "2026-27"; null until chosen. */
  year: string | null;
  semester: Semester | null;
  ectsTarget: number;
  completedModules: string[];
  shortlist: ShortlistItem[];
  notes: string;
  started: boolean;
}

export const layersSchema = z.object({
  decisionsRecorded: z.number().int().min(0),
  layers: z
    .array(
      z.object({
        n: z.number().int(),
        title: z.string(),
        status: z.enum(['public', 'publicDated', 'missing', 'atTcd']),
        dataset: z.enum(['host', 'tcd', 'both']).nullable(),
        body: z.string(),
      }),
    )
    .length(4),
});
export type Layers = z.infer<typeof layersSchema>;

export const planSchema = z.object({
  version: z.literal(1),
  year: z.string().regex(/^\d{4}-\d{2}$/).nullable(),
  semester: z.enum(['semester1', 'semester2', 'fullYear']).nullable(),
  ectsTarget: z.number().min(0).max(120),
  completedModules: z.array(z.string()),
  shortlist: z.array(
    z.object({
      code: z.string(),
      role: z.enum(['choice', 'backup']),
      rank: z.number().int(),
      period: z.number().int(),
    }),
  ),
  notes: z.string(),
  started: z.boolean(),
});
