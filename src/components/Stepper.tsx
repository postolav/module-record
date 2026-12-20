'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { hostCourses, hostRules } from '../data';
import { STEPS, progress } from '../lib/progress';
import { usePlan } from '../state/PlanProvider';
import s from './Stepper.module.css';

export function Stepper() {
  const raw = usePathname() ?? '/';
  const path = raw.length > 1 ? raw.replace(/\/$/, '') : raw;
  const { plan, ready, today } = usePlan();
  const p = ready ? progress(plan, hostCourses, hostRules, today) : null;
  const max = p?.maxReachable ?? 1;
  const current = STEPS.find((x) => x.path.replace(/\/$/, '') === path || (x.path === '/' && path === '/'))?.n ?? 0;

  return (
    <nav aria-label="Progress" className={s.nav}>
      <ol className={s.list}>
        {STEPS.map((step) => {
          const reachable = step.n === 0 || step.n <= max;
          const done = step.n >= 1 && step.n <= 3 && p?.complete[step.n as 1 | 2 | 3] === true && step.n !== current;
          const cls = [s.step, step.n === current ? s.current : '', done ? s.done : '', reachable ? '' : s.locked].join(' ');
          const body = (
            <>
              <span className={s.num} aria-hidden="true">{done ? '✓' : step.n === 0 ? '·' : step.n}</span>
              <span className={s.label}>{step.label}</span>
              {done && <span className="sr-only"> (completed)</span>}
            </>
          );
          return (
            <li key={step.n} className={cls}>
              {reachable ? (
                <Link href={step.path} aria-current={step.n === current ? 'step' : undefined} className={s.link}>{body}</Link>
              ) : (
                <span className={s.link} aria-disabled="true">{body}<span className="sr-only"> (not available yet)</span></span>
              )}
            </li>
          );
        })}
        <li className={`${s.step} ${s.locked}`}>
          <span className={s.link} aria-disabled="true">
            <span className={s.num} aria-hidden="true">5</span>
            <span className={s.text}>
              <span className={s.label}>Contribute</span>
              <span className={s.note}>Opens with the pilot</span>
            </span>
          </span>
        </li>
      </ol>
    </nav>
  );
}
