'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { homeModules, hostCourses, hostRules } from '../data';
import { STEPS, progress } from '../lib/progress';
import { usePlan } from './PlanProvider';

/** Sends the student back to the first incomplete step if they open a later one directly. */
export function useGuard(step: 1 | 2 | 3) {
  const { plan, ready } = usePlan();
  const router = useRouter();
  const p = ready ? progress(plan, homeModules, hostCourses, hostRules) : null;
  const allowed = p !== null && step <= p.maxReachable;
  useEffect(() => {
    if (p && !allowed) router.replace(STEPS[p.maxReachable].path);
  }, [p, allowed, router]);
  return { ready, allowed, progress: p };
}
