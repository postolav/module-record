import type { HostCourse, HomeModule, HostRules, Layers } from '../lib/schemas';
import host from './generated/host_courses.json';
import tcd from './generated/tcd_modules.json';
import rulesJson from './generated/host_rules.json';
import layersJson from './generated/layers.json';

// The generated JSON is validated by scripts/build-data.ts; these casts only restore the types.
export const hostCourses = host as HostCourse[];
export const tcdModules = tcd as HomeModule[];
export const hostRules = rulesJson as HostRules;
export const layers = layersJson as Layers;

/** Modules a student has normally completed before going abroad (Junior and Senior Freshman). */
export const completedCandidates = tcdModules.filter((m) => m.yearOfStudy < 3);
/** Junior Sophister modules: shown for reference only. */
export const referenceModules = tcdModules.filter((m) => m.yearOfStudy === 3);

export function latestDate(dates: string[]): string {
  return [...dates].sort().at(-1) as string;
}
export function earliestDate(dates: string[]): string {
  return [...dates].sort()[0] as string;
}
export const hostCapturedAt = latestDate(hostCourses.map((c) => c.capturedAt));
