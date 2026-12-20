'use client';

import { hostCourses, hostRules } from '../../data';
import { displayYear, formatDate } from '../../lib/dates';
import { ectsTotals, draftModel } from '../../lib/draft';
import { SEMESTER_LABEL } from '../../lib/labels';
import type { Plan } from '../../lib/schemas';
import { checkPlan, courseWarnings, periodDeadlines, resolveShortlist, type ResolvedItem } from '../../rules';
import { useGuard } from '../../state/useGuard';
import { usePlan } from '../../state/PlanProvider';
import { CourseTags } from '../../components/CourseTags';
import { Loading } from '../../components/Loading';
import { NextBar } from '../../components/NextBar';
import { RuleMessages } from '../../components/RuleMessages';
import s from './check.module.css';

function PlanRow({ r, group, index, plan, onSwap }: { r: ResolvedItem; group: ResolvedItem[]; index: number; plan: Plan; onSwap: (a: string, b: string) => void }) {
  const { dispatch } = usePlan();
  const c = r.course;
  const warnings = courseWarnings(c, hostCourses, hostRules).filter((m) => m.level !== 'info' || m.id === 'R5');
  const prev = group[index - 1];
  const next = group[index + 1];
  void plan;
  return (
    <li className={s.row}>
      <div>
        <p className={s.name}>{c.code} · {c.name}</p>
        <p className={s.meta}>{c.ects} ECTS · Period {r.period}</p>
        <CourseTags messages={warnings} />
        {c.periods.length > 1 && (
          <div className="field" style={{ marginTop: 8 }}>
            <label htmlFor={`p-${c.code}`}>Period for {c.code}</label>
            <select id={`p-${c.code}`} value={r.period} onChange={(e) => dispatch({ type: 'setPeriod', code: c.code, period: Number(e.target.value) })}>
              {c.periods.map((p) => <option key={p} value={p}>Period {p}</option>)}
            </select>
          </div>
        )}
      </div>
      <div className={s.actions}>
        <button type="button" className="btn quiet small" disabled={!prev} onClick={() => prev && onSwap(r.item.code, prev.item.code)}>
          Move up<span className="sr-only"> {c.code}</span>
        </button>
        <button type="button" className="btn quiet small" disabled={!next} onClick={() => next && onSwap(r.item.code, next.item.code)}>
          Move down<span className="sr-only"> {c.code}</span>
        </button>
        {r.item.role === 'choice' ? (
          <button type="button" className="btn small" onClick={() => dispatch({ type: 'setRole', code: c.code, role: 'backup' })}>
            Make Backup<span className="sr-only"> {c.code}</span>
          </button>
        ) : (
          <button type="button" className="btn small" onClick={() => dispatch({ type: 'setRole', code: c.code, role: 'choice' })}>
            Promote to Choice<span className="sr-only"> {c.code}</span>
          </button>
        )}
        <button type="button" className="btn quiet small" onClick={() => dispatch({ type: 'remove', code: c.code })}>
          Remove<span className="sr-only"> {c.code}</span>
        </button>
      </div>
    </li>
  );
}

export default function CheckPage() {
  const { ready, allowed, progress } = useGuard(3);
  const { plan, dispatch, today } = usePlan();
  if (!ready || !allowed || !progress || !plan.semester || !plan.year) return <Loading />;

  const messages = checkPlan(plan, hostCourses, hostRules, today);
  const deadlines = periodDeadlines(plan, hostCourses, hostRules, today);
  const model = draftModel(plan, hostCourses, hostRules);
  const totals = ectsTotals(plan, model, hostRules);
  const { outOfSemester } = resolveShortlist(plan, hostCourses, hostRules);
  const errors = messages.filter((m) => m.level === 'error').length;
  const swap = (a: string, b: string) => dispatch({ type: 'swap', a, b });
  const periods = [...new Set(model.choices.map((c) => c.period))];

  return (
    <>
      <h1>Check your plan</h1>
      <p className="mute">
        {displayYear(plan.year)} · {SEMESTER_LABEL[plan.semester]}. These checks use SBE&apos;s published limits and dates. They
        cannot say whether TCD will count a course.
      </p>

      <div className={s.totals}>
        {totals.map((t) => (
          <div key={t.semester} className={s.total} data-testid={`ects-${t.semester}`}>
            <b>{t.total}</b> of {t.target} ECTS
            <span className="small mute">{totals.length > 1 ? ` · ${SEMESTER_LABEL[t.semester]}` : ' · your target'}</span>
          </div>
        ))}
      </div>

      <h2>Messages</h2>
      <RuleMessages messages={messages} />

      <h2>Your Choices by period</h2>
      {periods.map((n) => {
        const group = model.choices.filter((c) => c.period === n);
        const p = hostRules.periods.find((x) => x.n === n);
        const d = deadlines.find((x) => x.period === n);
        return (
          <section key={n} className={s.period} aria-labelledby={`per-${n}`}>
            <h3 id={`per-${n}`}>Period {n}</h3>
            {p && d && (
              <p className="small mute" data-testid={`deadline-${n}`}>
                {d.state === 'closed' && <>Registration closed on {formatDate(d.deadline)}. </>}
                {d.state === 'open' && <>Register by {formatDate(d.deadline)} · {d.daysLeft === 0 ? 'today' : `${d.daysLeft} day${d.daysLeft === 1 ? '' : 's'} left`}. </>}
                {d.state === 'reference' && <>{hostRules.dataYear} deadline: {formatDate(d.deadline)} (for reference). </>}
                Teaching {formatDate(p.teachingStart)} to {formatDate(p.teachingEnd)}
                {d.state === 'reference' ? ` in ${hostRules.dataYear}` : ''}.
              </p>
            )}
            <ul className={s.rows}>
              {group.map((r, i) => <PlanRow key={r.course.code} r={r} group={group} index={i} plan={plan} onSwap={swap} />)}
            </ul>
          </section>
        );
      })}

      <h2>Backups</h2>
      {model.backups.length === 0 ? (
        <p className="mute">No Backups yet. Add some on the Shortlist screen in case a late change leaves you short.</p>
      ) : (
        <ul className={s.rows}>
          {model.backups.map((r, i) => <PlanRow key={r.course.code} r={r} group={model.backups} index={i} plan={plan} onSwap={swap} />)}
        </ul>
      )}

      {outOfSemester.length > 0 && (
        <>
          <h2>Out of semester</h2>
          <p className="small mute">Not checked. These run outside {SEMESTER_LABEL[plan.semester]}.</p>
          <ul>
            {outOfSemester.map((r) => <li key={r.course.code}>{r.course.code} {r.course.name}</li>)}
          </ul>
        </>
      )}

      <NextBar
        backHref="/shortlist/"
        nextHref="/draft/"
        nextLabel="Next: Draft"
        blockedReason={errors > 0 ? `Resolve ${errors} error${errors === 1 ? '' : 's'} to continue.` : null}
      />
    </>
  );
}
