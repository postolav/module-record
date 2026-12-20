'use client';

import { createContext, useContext, useEffect, useReducer, useState, type Dispatch, type ReactNode } from 'react';
import { localToday } from '../lib/dates';
import type { Plan } from '../lib/schemas';
import { STORAGE_KEY, newPlan, parsePlan, reducer, type Action } from './plan';

interface Ctx {
  plan: Plan;
  dispatch: Dispatch<Action>;
  /** False until the saved plan and today's date have been read in the browser. */
  ready: boolean;
  today: string;
}

const PlanContext = createContext<Ctx | null>(null);

export function PlanProvider({ children }: { children: ReactNode }) {
  const [plan, dispatch] = useReducer(reducer, undefined, newPlan);
  const [today, setToday] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  // Read the saved plan and the local date after the page loads, never at build time.
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      /* storage blocked: start fresh */
    }
    const p = parsePlan(saved);
    if (p) dispatch({ type: 'hydrate', plan: p });
    setToday(localToday());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
    } catch {
      /* storage full or blocked: the plan still works for this visit */
    }
  }, [plan, loaded]);

  return (
    <PlanContext.Provider value={{ plan, dispatch, ready: loaded && today !== null, today: today ?? '' }}>
      {children}
    </PlanContext.Provider>
  );
}

export function usePlan(): Ctx {
  const c = useContext(PlanContext);
  if (!c) throw new Error('usePlan must be used inside PlanProvider');
  return c;
}
