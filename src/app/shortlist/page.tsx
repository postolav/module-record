'use client';

import { useMemo, useState } from 'react';
import { CalendarDays, Coins, Languages } from 'lucide-react';
import { hostCourses, hostRules } from '../../data';
import { SEMESTER_LABEL } from '../../lib/labels';
import type { HostCourse } from '../../lib/schemas';
import { courseInSemester, courseWarnings, periodsForSemester, resolveShortlist } from '../../rules';
import { useGuard } from '../../state/useGuard';
import { usePlan } from '../../state/PlanProvider';
import { CourseDrawer, defaultPeriod } from '../../components/CourseDrawer';
import { CourseTags } from '../../components/CourseTags';
import { Loading } from '../../components/Loading';
import { MetaItem, MetaRow, TitleRow, WebLink, languageName } from '../../components/Meta';
import { NextBar } from '../../components/NextBar';
import s from './shortlist.module.css';

export default function ShortlistPage() {
  const { ready, allowed } = useGuard(2);
  const { plan, dispatch } = usePlan();
  const [q, setQ] = useState('');
  const [period, setPeriod] = useState('');
  const [kind, setKind] = useState('');
  const [warn, setWarn] = useState('');
  const [open, setOpen] = useState<HostCourse | null>(null);

  const semesterCourses = useMemo(
    () => hostCourses.filter((c) => c.exchangeEligible && courseInSemester(c, hostRules, plan.semester)),
    [plan.semester],
  );
  const warnings = useMemo(() => new Map(hostCourses.map((c) => [c.code, courseWarnings(c, hostCourses, hostRules)])), []);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return semesterCourses.filter((c) => {
      if (needle && ![c.code, c.name, ...c.learningOutcomes].some((t) => t.toLowerCase().includes(needle))) return false;
      if (period && !c.periods.includes(Number(period))) return false;
      if (kind === 'ebc' && !c.code.startsWith('EBC')) return false;
      if (kind === 'benc' && !c.code.startsWith('BENC')) return false;
      const hasWarning = (warnings.get(c.code) ?? []).some((m) => m.level === 'warning');
      if (warn === 'clean' && hasWarning) return false;
      if (warn === 'warn' && !hasWarning) return false;
      return true;
    });
  }, [semesterCourses, warnings, q, period, kind, warn]);

  if (!ready || !allowed || !plan.semester) return <Loading />;

  const allowedPeriods = periodsForSemester(hostRules, plan.semester);
  const { inPlan, outOfSemester } = resolveShortlist(plan, hostCourses, hostRules);
  const choices = inPlan.filter((r) => r.item.role === 'choice').length;
  const backups = inPlan.length - choices;
  const byCode = new Map(plan.shortlist.map((x) => [x.code, x]));

  return (
    <>
      <h1>Shortlist courses</h1>
      <p className="mute">
        Courses SBE lists for exchange students in {SEMESTER_LABEL[plan.semester]} (periods {allowedPeriods.join(', ')}). Add the ones you
        would like as a <b>Choice</b>, and keep some as <b>Backup</b> in case a late change leaves you short.
      </p>

      <div className={s.controls}>
        <div className="field">
          <label htmlFor="q">Search code, title or learning outcome</label>
          <input id="q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. marketing, EBC2063" />
        </div>
        <div className="field">
          <label htmlFor="period">Period</label>
          <select id="period" value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="">All periods</option>
            {allowedPeriods.map((p) => <option key={p} value={p}>Period {p}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="kind">Type</label>
          <select id="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">All courses</option>
            <option value="ebc">EBC (6.5 ECTS)</option>
            <option value="benc">BENC, Business Engineering (5 ECTS)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="warn">Warnings</label>
          <select id="warn" value={warn} onChange={(e) => setWarn(e.target.value)}>
            <option value="">Any</option>
            <option value="clean">No warnings</option>
            <option value="warn">With warnings</option>
          </select>
        </div>
      </div>

      <p className={s.count} role="status" aria-live="polite" data-testid="count">
        {shown.length} of {semesterCourses.length} courses
      </p>

      <ul className={s.list} aria-label="Courses">
        {shown.map((c) => {
          const mine = byCode.get(c.code);
          return (
            <li key={c.code} className={s.row} data-code={c.code}>
              <div>
                <TitleRow code={c.code} title={c.name} />
                <MetaRow>
                  <MetaItem icon={<Coins size={15} />}>{c.ects} ECTS</MetaItem>
                  {c.language.length > 0 && (
                    <MetaItem icon={<Languages size={15} />}>{c.language.map(languageName).join(', ')}</MetaItem>
                  )}
                  <MetaItem icon={<CalendarDays size={15} />}>{c.periods.length > 1 ? 'Periods' : 'Period'} {c.periods.join(', ')}</MetaItem>
                </MetaRow>
                <CourseTags messages={warnings.get(c.code) ?? []} />
              </div>
              <div className={s.actions}>
                <button type="button" className="btn quiet small" onClick={() => setOpen(c)}>
                  Details<span className="sr-only"> for {c.code} {c.name}</span>
                </button>
                {mine ? (
                  <>
                    <span className="tag ok">{mine.role === 'choice' ? 'Choice' : 'Backup'}</span>
                    <button type="button" className="btn quiet small" onClick={() => dispatch({ type: 'remove', code: c.code })}>
                      Remove<span className="sr-only"> {c.code}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="btn primary small" onClick={() => dispatch({ type: 'add', code: c.code, role: 'choice', period: defaultPeriod(c, allowedPeriods) })}>
                      Add as Choice<span className="sr-only"> {c.code}</span>
                    </button>
                    <button type="button" className="btn small" onClick={() => dispatch({ type: 'add', code: c.code, role: 'backup', period: defaultPeriod(c, allowedPeriods) })}>
                      Add as Backup<span className="sr-only"> {c.code}</span>
                    </button>
                  </>
                )}
                <WebLink href={c.url} label={`Open the official course page for ${c.code} ${c.name}`} />
              </div>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className="mute">No courses fit these filters. Clear the search or a filter to see more.</p>}

      {outOfSemester.length > 0 && (
        <section className={s.out} aria-labelledby="oos">
          <h2 id="oos">Out of semester</h2>
          <p className="small mute">These run outside {SEMESTER_LABEL[plan.semester]} and are left out of the checks. They are kept in case you change semester.</p>
          <ul>
            {outOfSemester.map((r) => (
              <li key={r.course.code}>
                {r.course.code} {r.course.name} · period {r.course.periods.join(', ')}{' '}
                <button type="button" className="btn quiet small" onClick={() => dispatch({ type: 'remove', code: r.course.code })}>
                  Remove<span className="sr-only"> {r.course.code}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className={s.summary} role="status">Your plan: {choices} Choice{choices === 1 ? '' : 's'}, {backups} Backup{backups === 1 ? '' : 's'}.</p>
      <NextBar
        backHref="/setup/"
        nextHref="/check/"
        nextLabel="Next: Check"
        blockedReason={choices > 0 ? null : 'Add at least one Choice to continue.'}
      />
      <CourseDrawer course={open} onClose={() => setOpen(null)} />
    </>
  );
}
