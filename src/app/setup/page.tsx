'use client';

import { useEffect, useState } from 'react';
import { CirclePlus } from 'lucide-react';
import { homeModules, hostCourses, hostRules } from '../../data';
import { SEMESTER_LABEL } from '../../lib/labels';
import { homeInSemester, homePicks } from '../../lib/progress';
import type { HomeModule, Semester } from '../../lib/schemas';
import { resolveShortlist } from '../../rules';
import { usePlan } from '../../state/PlanProvider';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Loading } from '../../components/Loading';
import { HomeMeta } from '../../components/Meta';
import { ModuleSheet } from '../../components/ModuleSheet';
import { EmptyCard, PickRow, PickerCard, StepFooter, StepHeader } from '../../components/Picker';
import s from '../../components/Picker.module.css';

const SEMESTERS: Semester[] = ['semester1', 'semester2', 'fullYear'];

export default function SetupPage() {
  const { plan, dispatch, ready } = usePlan();
  const [pending, setPending] = useState<Semester | null>(null);
  const [open, setOpen] = useState<HomeModule | null>(null);
  const [said, setSaid] = useState('');
  const [target, setTarget] = useState(String(plan.ectsTarget));
  useEffect(() => setTarget(String(plan.ectsTarget)), [plan.ectsTarget]);

  if (!ready) return <Loading />;

  const picks = homePicks(plan, homeModules);
  const available = homeModules.filter((m) => homeInSemester(m, plan.semester) && !plan.homeModules.includes(m.code));
  const ects = picks.reduce((sum, m) => sum + m.ects, 0);
  const goal = plan.ectsTarget * (plan.semester === 'fullYear' ? 2 : 1);

  const outside = (semester: Semester) => resolveShortlist({ ...plan, semester }, hostCourses, hostRules).outOfSemester.length;
  function chooseSemester(next: Semester) {
    if (plan.semester !== null && outside(next) > outside(plan.semester)) setPending(next);
    else dispatch({ type: 'setSemester', semester: next });
  }

  function toggle(code: string) {
    const added = !plan.homeModules.includes(code);
    dispatch({ type: 'toggleHome', code });
    setSaid(`${code} ${added ? 'added to' : 'removed from'} your modules`);
  }

  let blocked: string | null = null;
  if (plan.semester === null) blocked = 'Choose your semester.';
  else if (picks.length === 0) blocked = 'Add at least one Trinity module.';

  return (
    <>
      <StepHeader step={1} fill={goal > 0 ? ects / goal : 1} title="Select your home modules">
        Pick what you would take in third year if you stayed at Trinity.
      </StepHeader>

      <div className={s.controls}>
        <div className="field">
          <label htmlFor="semester">Semester abroad</label>
          <select id="semester" value={plan.semester ?? ''} onChange={(e) => chooseSemester(e.target.value as Semester)}>
            <option value="" disabled>Choose…</option>
            {SEMESTERS.map((x) => <option key={x} value={x}>{SEMESTER_LABEL[x]}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="target">ECTS per semester</label>
          <input
            id="target"
            type="number"
            inputMode="decimal"
            min={0}
            max={60}
            step={0.5}
            value={target}
            onChange={(e) => {
              setTarget(e.target.value);
              const v = e.target.valueAsNumber;
              if (Number.isFinite(v) && v >= 0 && v <= 60) dispatch({ type: 'setTarget', value: v });
            }}
          />
        </div>
      </div>

      <div aria-live="polite" className="sr-only">{said}</div>
      <div className={s.grid}>
        <PickerCard id="available" title="Available modules">
          {available.length === 0 ? (
            <EmptyCard>{plan.semester === null ? 'Choose a semester to see your Trinity modules.' : 'All available modules are in your picks.'}</EmptyCard>
          ) : (
            <div className={s.scroll}>
              <ul className={s.list} aria-labelledby="available">
                {available.map((m) => (
                  <PickRow key={m.code} code={m.code} title={m.name} url={m.url} action="add" meta={<HomeMeta module={m} />} onToggle={() => toggle(m.code)} onOpen={() => setOpen(m)} />
                ))}
              </ul>
            </div>
          )}
        </PickerCard>

        <PickerCard full id="yours" title="Your modules" aside={<span className={s.aside} data-testid="home-ects"><b>{ects}</b> of {goal} ECTS</span>}>
          {picks.length === 0 ? (
            <EmptyCard>Click the <CirclePlus size={15} role="img" aria-label="plus" /> button to add modules you would take at Trinity.</EmptyCard>
          ) : (
            <div className={s.scroll}>
              <ul className={s.list} aria-labelledby="yours">
                {picks.map((m) => (
                  <PickRow key={m.code} code={m.code} title={m.name} url={m.url} action="remove" meta={<HomeMeta module={m} />} onToggle={() => toggle(m.code)} onOpen={() => setOpen(m)} />
                ))}
              </ul>
            </div>
          )}
        </PickerCard>
      </div>

      <StepFooter backHref="/" nextHref="/shortlist/" blockedReason={blocked} />

      <ModuleSheet module={open} picked={open !== null && plan.homeModules.includes(open.code)} onToggle={toggle} onClose={() => setOpen(null)} />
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
          {pending && outside(pending)} of your Maastricht courses will fall outside {pending && SEMESTER_LABEL[pending]}. They are
          kept, but left out of your plan unless you change back.
        </p>
      </ConfirmDialog>
    </>
  );
}
