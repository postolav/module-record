import type { Semester } from './schemas';

export const SEMESTER_LABEL: Record<Semester, string> = {
  semester1: 'Semester 1',
  semester2: 'Semester 2',
  fullYear: 'Full year',
};
export const ROLE_LABEL = { choice: 'Choice', backup: 'Backup' } as const;
