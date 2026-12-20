'use client';

import { useEffect, useState } from 'react';
import { CalendarCheck, CalendarDays, Coins } from 'lucide-react';
import { completedCandidates, hostRules, referenceModules } from '../../data';
import { daysBetween, displayYear, formatDate, nextYear } from '../../lib/dates';
import { SEMESTER_LABEL } from '../../lib/labels';
import type { Semester } from '../../lib/schemas';
import { periodsForSemester } from '../../rules';
import { resolveShortlist } from '../../rules';
import { hostCourses } from '../../data';
import { usePlan } from '../../state/PlanProvider';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Loading } from '../../components/Loading';
import { MetaItem, MetaRow, TitleRow, WebLink } from '../../components/Meta';
import { NextBar } from '../../components/NextBar';
import s from './setup.module.css';

const SEMESTERS: Semester[] = ['semester1', 'semester2', 'fullYear'];

export default function SetupPage() {
  const { plan, dispatch, ready, today } = usePlan();
  const [pending, setPending] = useState<Semester | null>(null);
  const [target, setTarget] = useState(String(plan.ectsTarget));
  useEffect(() => setTarget(String(plan.ectsTarget)), [plan.ectsTarget]);

  if (!ready) return <Loading />;

  const dataYear = hostRules.dataYear;
  const laterYear = nextYear(dataYear);
  const closedCount = hostRules.periods.filter((p) => daysBetween(today, p.registrationDeadline) < 0).length;

  function chooseSemester(next: Semester) {
    if (plan.semester === next) return;
    if (plan.semester !== null && plan.shortlist.length > 0) {
      const after = resolveShortlist({ ...plan, semester: next }, hostCourses, hostRules);
      const before = resolveShortlist(plan, hostCourses, hostRules);
      if (after.outOfSemester.length !== before.outOfSemester.length) {
        setPending(next);
        return;
      }
    }
    dispatch({ type: 'setSemester', semester: next });
  }

  const outCount = pending ? resolveShortlist({ ...plan, semester: pending }, hostCourses, hostRules).outOfSemester.length : 0;
  const ok = plan.year !== null && plan.semester !== null;

  return (
    <>
      <h1>Set up your exchange</h1>
      <p className="mute">Your progress is automatically saved in this browser.</p>

      <fieldset>
        <legend>Academic year of your exchange</legend>
        <label className="choice">
          <input type="radio" name="year" checked={plan.year === dataYear} onChange={() => dispatch({ type: 'setYear', year: dataYear })} />
          <div>
            <b>{displayYear(dataYear)}</b>
            <span className="hint">
              SBE dates are published for this year.{' '}
              {closedCount > 0 ? `${closedCount} of ${hostRules.periods.length} registration deadlines have already passed.` : 'No registration deadline has passed yet.'}
            </span>
          </div>
        </label>
        <label className="choice">
          <input type="radio" name="year" checked={plan.year === laterYear} onChange={() => dispatch({ type: 'setYear', year: laterYear })} />
          <div>
            <b>{displayYear(laterYear)}</b>
            <span className="hint">
              SBE has not published these dates yet. The {displayYear(dataYear)} dates are shown for reference.
            </span>
          </div>
        </label>
      </fieldset>

      <fieldset>
        <legend>Exchange semester</legend>
        {SEMESTERS.map((sem) => {
          const ps = periodsForSemester(hostRules, sem);
          return (
            <label key={sem} className="choice">
              <input type="radio" name="semester" checked={plan.semester === sem} onChange={() => chooseSemester(sem)} />
              <div>
                <b>{SEMESTER_LABEL[sem]}</b>
                <span className="hint">Periods {ps.join(', ')}</span>
              </div>
            </label>
          );
        })}
      </fieldset>

      <fieldset>
        <legend>ECTS target per semester</legend>
        <div className="field">
          <label htmlFor="target">ECTS to aim for in each semester</label>
          <input
            id="target"
            type="number"
            inputMode="decimal"
            min={0}
            max={60}
            step={0.5}
            value={target}
            aria-describedby="target-hint"
            className={s.target}
            onChange={(e) => {
              setTarget(e.target.value);
              const v = e.target.valueAsNumber;
              if (Number.isFinite(v) && v >= 0 && v <= 60) dispatch({ type: 'setTarget', value: v });
            }}
          />
          <span id="target-hint">Default 30. Confirm your target with your coordinator.</span>
        </div>
      </fieldset>

      <fieldset>
        <legend>Trinity modules you have already completed</legend>
        <p className="small mute">
          Your Junior Freshman and Senior Freshman modules. Untick any you have not taken.
        </p>
        {completedCandidates.map((m) => (
          <label key={m.code} className={`choice ${s.row}`}>
            <input
              type="checkbox"
              checked={plan.completedModules.includes(m.code)}
              onChange={() => dispatch({ type: 'toggleModule', code: m.code })}
            />
            <div>
              <TitleRow code={m.code} title={m.name} />
              <MetaRow>
                <MetaItem icon={<Coins size={15} />}>{m.ects} ECTS</MetaItem>
                <MetaItem icon={<CalendarDays size={15} />}>{m.term.charAt(0).toUpperCase() + m.term.slice(1)}</MetaItem>
                <MetaItem icon={<CalendarCheck size={15} />}>Captured {formatDate(m.capturedAt)}</MetaItem>
              </MetaRow>
            </div>
            <WebLink href={m.url} label={`Open the module outline for ${m.code} ${m.name}`} />
          </label>
        ))}
        <details className={s.ref}>
          <summary>Trinity Junior Sophister modules, for reference ({referenceModules.length})</summary>
          <p className="small mute">
            What you would take at Trinity in your third year. Shown so you can see what you would be replacing. This list does not
            link any Trinity module to a Maastricht course.
          </p>
        </details>
      </fieldset>

      <NextBar
        backHref="/"
        nextHref="/shortlist/"
        nextLabel="Next: Shortlist"
        blockedReason={ok ? null : 'Choose an academic year and a semester to continue.'}
      />

      <ConfirmDialog
        open={pending !== null}
        title="Change your semester?"
        confirmLabel="Change semester"
        cancelLabel="Keep current semester"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) dispatch({ type: 'setSemester', semester: pending });
          setPending(null);
        }}
      >
        <p>
          {outCount} of your shortlisted {outCount === 1 ? 'course runs' : 'courses run'} outside the periods of{' '}
          {pending ? SEMESTER_LABEL[pending] : ''}.
        </p>
        <p>They are not deleted. They move to &ldquo;Out of semester&rdquo; and are left out of the checks.</p>
      </ConfirmDialog>
    </>
  );
}
