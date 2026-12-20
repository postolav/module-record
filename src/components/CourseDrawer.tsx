'use client';

import { useEffect, useRef } from 'react';
import { hostCourses, hostRules, referenceModules } from '../data';
import { formatDate } from '../lib/dates';
import { SEMESTER_LABEL } from '../lib/labels';
import type { HostCourse, Role } from '../lib/schemas';
import { courseWarnings, periodsForSemester } from '../rules';
import { usePlan } from '../state/PlanProvider';
import { RuleMessages } from './RuleMessages';
import s from './CourseDrawer.module.css';

/** The period a new shortlist entry starts in: the first of the course's periods inside the chosen semester. */
export function defaultPeriod(course: HostCourse, allowed: number[]): number {
  return course.periods.find((p) => allowed.includes(p)) ?? (course.periods[0] as number);
}

interface Props {
  course: HostCourse | null;
  onClose: () => void;
}

export function CourseDrawer({ course, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const { plan, dispatch } = usePlan();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (course && !d.open) d.showModal();
    if (!course && d.open) d.close();
  }, [course]);

  const allowed = periodsForSemester(hostRules, plan.semester);
  const inPlan = course ? plan.shortlist.find((x) => x.code === course.code) : undefined;
  const messages = course ? courseWarnings(course, hostCourses, hostRules) : [];
  const trinity = referenceModules.filter(
    (m) => plan.semester === 'fullYear' || m.term === 'full year' || (plan.semester === 'semester1' ? m.term === 'semester 1' : m.term === 'semester 2'),
  );

  function add(role: Role) {
    if (course) dispatch({ type: 'add', code: course.code, role, period: defaultPeriod(course, allowed) });
  }

  return (
    <dialog
      ref={ref}
      className={s.drawer}
      aria-labelledby="drawer-title"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      {course && (
        <div className={s.inner}>
          <div className={s.head}>
            <div>
              <p className="small mute" style={{ margin: 0 }}>{course.code}</p>
              <h2 id="drawer-title" className={s.title}>{course.name}</h2>
            </div>
            <button type="button" className="btn quiet small" onClick={onClose}>Close</button>
          </div>

          <p className={s.facts}>
            <span>{course.ects} ECTS</span>
            <span>EQF level {course.eqfLevel}</span>
            <span>{course.periods.length > 1 ? 'Periods' : 'Period'} {course.periods.join(', ')}</span>
            <span>{course.language.join(', ').toUpperCase() || 'Language not listed'}</span>
          </p>

          <p className={s.stamp}>
            {course.exchangeEligible ? 'Listed as open to exchange students' : 'Not listed as open to exchange students'} on the{' '}
            {hostRules.courseListSource}, captured {formatDate(course.capturedAt)}.
          </p>

          <div className={s.actions}>
            {inPlan ? (
              <>
                <span className="tag ok">In your plan as {inPlan.role === 'choice' ? 'a Choice' : 'a Backup'}</span>
                {inPlan.role === 'backup' && (
                  <button className="btn small" onClick={() => dispatch({ type: 'setRole', code: course.code, role: 'choice' })}>Make Choice</button>
                )}
                {inPlan.role === 'choice' && (
                  <button className="btn small" onClick={() => dispatch({ type: 'setRole', code: course.code, role: 'backup' })}>Make Backup</button>
                )}
                <button className="btn quiet small" onClick={() => dispatch({ type: 'remove', code: course.code })}>Remove</button>
              </>
            ) : (
              <>
                <button className="btn primary small" onClick={() => add('choice')}>Add as Choice</button>
                <button className="btn small" onClick={() => add('backup')}>Add as Backup</button>
              </>
            )}
          </div>

          <h3>Checks</h3>
          {messages.length > 0 ? <RuleMessages messages={messages} /> : <p className="small mute">No course-level warnings.</p>}

          <h3>Learning outcomes</h3>
          {course.learningOutcomes.length > 0 ? (
            <ul>{course.learningOutcomes.map((o, i) => <li key={i}>{o}</li>)}</ul>
          ) : (
            <p className="small mute">No learning outcomes published by SBE.</p>
          )}

          <h3>Assessment</h3>
          {course.assessment.length > 0 ? (
            <ul>
              {course.assessment.map((a) => (
                <li key={a.label}>
                  {a.label}{' '}
                  <span className="small mute">{a.weight === 'notPublished' ? 'weight not published' : `${a.weight}%`}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small mute">No assessment components published.</p>
          )}
          <p className="small mute">Workload: not published by SBE.</p>

          <h3>Past TCD decisions</h3>
          <p>None recorded yet.</p>

          <p>
            <a href={course.url} target="_blank" rel="noreferrer">
              Official course page (opens in a new tab)<span className="sr-only"> for {course.code}</span>
            </a>
          </p>

          {plan.semester && (
            <details className={s.trinity}>
              <summary>Trinity modules you would take in {SEMESTER_LABEL[plan.semester]}</summary>
              <p className="small mute">
                Junior Sophister modules, listed for reference only. Module Record does not link any Trinity module to this course.
              </p>
              <ul>
                {trinity.map((m) => (
                  <li key={m.code}>
                    <a href={m.url}>{m.name}</a> <span className="small mute">{m.code} · {m.term}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </dialog>
  );
}
