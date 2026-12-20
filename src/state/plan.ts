import { completedCandidates } from '../data';
import { planSchema, type Plan, type Role, type Semester, type ShortlistItem } from '../lib/schemas';

export const STORAGE_KEY = 'moduleRecord.plan.v1';
export const DEFAULT_TARGET = 30;

export function newPlan(): Plan {
  return {
    version: 1,
    year: null,
    semester: null,
    ectsTarget: DEFAULT_TARGET,
    completedModules: completedCandidates.map((m) => m.code),
    shortlist: [],
    notes: '',
    started: false,
  };
}

/** Returns a valid plan, or null when the stored text is missing, corrupt or from another version. */
export function parsePlan(raw: string | null): Plan | null {
  if (!raw) return null;
  try {
    const res = planSchema.safeParse(JSON.parse(raw));
    return res.success ? res.data : null;
  } catch {
    return null;
  }
}

export type Action =
  | { type: 'hydrate'; plan: Plan }
  | { type: 'start' }
  | { type: 'setYear'; year: string }
  | { type: 'setSemester'; semester: Semester }
  | { type: 'setTarget'; value: number }
  | { type: 'toggleModule'; code: string }
  | { type: 'add'; code: string; role: Role; period: number }
  | { type: 'remove'; code: string }
  | { type: 'setRole'; code: string; role: Role }
  | { type: 'setPeriod'; code: string; period: number }
  | { type: 'swap'; a: string; b: string }
  | { type: 'reset' };

const renumber = (list: ShortlistItem[]): ShortlistItem[] => list.map((s, i) => ({ ...s, rank: i + 1 }));

export function reducer(state: Plan, action: Action): Plan {
  switch (action.type) {
    case 'hydrate':
      return action.plan;
    case 'start':
      return { ...state, started: true };
    case 'setYear':
      return { ...state, year: action.year };
    case 'setSemester':
      return { ...state, semester: action.semester };
    case 'setTarget':
      return { ...state, ectsTarget: action.value };
    case 'toggleModule':
      return {
        ...state,
        completedModules: state.completedModules.includes(action.code)
          ? state.completedModules.filter((c) => c !== action.code)
          : [...state.completedModules, action.code],
      };
    case 'add': {
      const exists = state.shortlist.some((s) => s.code === action.code);
      const shortlist = exists
        ? state.shortlist.map((s) => (s.code === action.code ? { ...s, role: action.role } : s))
        : [...state.shortlist, { code: action.code, role: action.role, rank: 0, period: action.period }];
      return { ...state, shortlist: renumber(shortlist) };
    }
    case 'remove':
      return { ...state, shortlist: renumber(state.shortlist.filter((s) => s.code !== action.code)) };
    case 'setRole':
      return { ...state, shortlist: state.shortlist.map((s) => (s.code === action.code ? { ...s, role: action.role } : s)) };
    case 'setPeriod':
      return { ...state, shortlist: state.shortlist.map((s) => (s.code === action.code ? { ...s, period: action.period } : s)) };
    case 'swap': {
      const list = [...state.shortlist];
      const i = list.findIndex((s) => s.code === action.a);
      const j = list.findIndex((s) => s.code === action.b);
      if (i < 0 || j < 0) return state;
      [list[i], list[j]] = [list[j] as ShortlistItem, list[i] as ShortlistItem];
      return { ...state, shortlist: renumber(list) };
    }
    case 'reset':
      return newPlan();
  }
}
