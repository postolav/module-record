'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ChevronDown, CirclePlus, TriangleAlert } from 'lucide-react';
import { homeModules, hostCourses, hostRules } from '../../data';
import { formatDate } from '../../lib/dates';
import { draftModel, ectsTotals } from '../../lib/draft';
import { homePicks } from '../../lib/progress';
import { rankByRecords, type Ranked, type Support } from '../../lib/records';
import type { HostCourse } from '../../lib/schemas';
import {
  checkPlan,
  courseInSemester,
  courseWarnings,
  defaultPeriod,
  periodsForSemester,
  resolveShortlist,
  type ResolvedItem,
} from '../../rules';
import { usePlan } from '../../state/PlanProvider';
import { useRecords } from '../../state/RecordsProvider';
import { useGuard } from '../../state/useGuard';
import { Loading } from '../../components/Loading';
import { HostMeta, MetaItem, languageName } from '../../components/Meta';
import { ModuleSheet } from '../../components/ModuleSheet';
import { EmptyCard, PickRow, PickerCard, StepFooter, StepHeader } from '../../components/Picker';
import { Sheet } from '../../components/Sheet';
import s from '../../components/Picker.module.css';
import sheet from '../../components/Sheet.module.css';

interface Filters {
  periods: number[];
  languages: string[];
  noWarnings: boolean;
}
const NO_FILTERS: Filters = { periods: [], languages: [], noWarnings: false };
const LANGUAGES = [...new Set(hostCourses.flatMap((c) => c.language))].sort();
const flip = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** The same-title warning, short enough for a row. The details sheet has the full text. */
const cautions = new Map(
  hostCourses.map((c) => {
    const shared = courseWarnings(c, hostCourses, hostRules).some((w) => w.id === 'R3');
    return [c.code, shared ? 'Shares a title' : null];
  }),
);

function Badge({ support }: { support: Support }) {
  if (support.decided === 0) return null;
  const share = support.counted / support.decided;
  const band = share >= 0.8 ? s.good : share < 0.5 ? s.weak : '';
  return <span className={`${s.badge} ${band}`}>Counted for {support.counted} of {support.decided}</span>;
}

function Meta({ course, support }: { course: HostCourse; support?: Support }) {
  const caution = cautions.get(course.code);
  return (
    <HostMeta course={course} lead={support && <Badge support={support} />}>
      {caution && <MetaItem icon={<TriangleAlert size={15} className={s.caution} />}><span className={s.caution}>{caution}</span></MetaItem>}
    </HostMeta>
  );
}

export default function ShortlistPage() {
  const { ready, allowed, progress } = useGuard(2);
  const { plan, dispatch } = usePlan();
  const { records, status: recordsStatus } = useRecords();
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [open, setOpen] = useState<HostCourse | null>(null);
  const [said, setSaid] = useState('');

  const ranked = useMemo(() => {
    const courses = hostCourses.filter((c) => c.exchangeEligible && courseInSemester(c, hostRules, plan.semester));
    return rankByRecords(courses, records, homePicks(plan, homeModules).map((m) => m.code));
  }, [plan, records]);

  if (!ready || !allowed || !progress || !plan.semester) return <Loading />;

  const allowedPeriods = periodsForSemester(hostRules, plan.semester);
  const picked = new Set(plan.shortlist.map((x) => x.code));
  const needle = q.trim().toLowerCase();
  const fits = ({ course: c }: Ranked<HostCourse>) =>
    !picked.has(c.code) &&
    (!needle || [c.code, c.name, ...c.learningOutcomes].some((t) => t.toLowerCase().includes(needle))) &&
    (filters.periods.length === 0 || c.periods.some((p) => filters.periods.includes(p))) &&
    (filters.languages.length === 0 || c.language.some((l) => filters.languages.includes(l))) &&
    (!filters.noWarnings || cautions.get(c.code) === null);
  const backed = ranked.backed.filter(fits);
  const rest = ranked.rest.filter(fits);
  const shown = backed.length + rest.length;
  const anyBacked = ranked.backed.length > 0;
  const active = [filters.periods.length > 0, filters.languages.length > 0, filters.noWarnings].filter(Boolean).length;

  const model = draftModel(plan, hostCourses, hostRules);
  const totals = ectsTotals(plan, model, hostRules);
  const fill = totals.reduce((sum, t) => sum + (t.target > 0 ? Math.min(t.total / t.target, 1) : 1), 0) / totals.length;
  const { outOfSemester } = resolveShortlist(plan, hostCourses, hostRules);
  const messages = checkPlan(plan, hostCourses, hostRules);

  function toggle(code: string) {
    const c = hostCourses.find((x) => x.code === code);
    if (!c) return;
    if (picked.has(code)) dispatch({ type: 'remove', code });
    else dispatch({ type: 'add', code, role: 'choice', period: defaultPeriod(c, allowedPeriods) });
    setSaid(`${code} ${picked.has(code) ? 'removed from' : 'added to'} your courses`);
  }

  const availableRows = (rows: Ranked<HostCourse>[], label: string) => (
    <ul className={s.list} aria-label={label}>
      {rows.map(({ course: c, support }) => (
        <PickRow key={c.code} code={c.code} title={c.name} url={c.url} action="add" meta={<Meta course={c} support={support} />} onToggle={() => toggle(c.code)} onOpen={() => setOpen(c)} />
      ))}
    </ul>
  );

  const pickedRows = (rows: ResolvedItem[], label: string, inSemester = true) => (
    <ul className={s.list} aria-label={label}>
      {rows.map(({ course: c, item, period }) => (
        <PickRow
          key={c.code}
          code={c.code}
          title={c.name}
          url={c.url}
          action="remove"
          meta={<Meta course={c} />}
          onToggle={() => toggle(c.code)}
          onOpen={() => setOpen(c)}
          extra={
            inSemester && (
              <>
                {c.periods.length > 1 && (
                  <select aria-label={`Period for ${c.code}`} value={period} onChange={(e) => dispatch({ type: 'setPeriod', code: c.code, period: Number(e.target.value) })}>
                    {c.periods.map((p) => <option key={p} value={p}>Take in period {p}</option>)}
                  </select>
                )}
                <button type="button" className={s.link} onClick={() => dispatch({ type: 'setRole', code: c.code, role: item.role === 'choice' ? 'backup' : 'choice' })}>
                  {item.role === 'choice' ? 'Make backup' : 'Make first choice'}<span className="sr-only"> {c.code}</span>
                </button>
              </>
            )
          }
        />
      ))}
    </ul>
  );

  const blocked = model.choices.length === 0 ? 'Add at least one course.' : null;

  return (
    <>
      <StepHeader step={2} fill={fill} title="Select your modules abroad">
        Choose what to take in Maastricht instead. Courses that counted for past students, in place of your Trinity modules or in a mobility window, come first.
      </StepHeader>

      <div aria-live="polite" className="sr-only">{said}</div>
      <div className={s.grid}>
        <PickerCard
          id="available"
          title={anyBacked ? 'Recommended modules' : 'Available modules'}
          aside={
            <button type="button" className={s.chip} onClick={() => setFiltersOpen(true)} aria-haspopup="dialog">
              {active > 0 && <span className={s.dot} aria-hidden="true" />}
              {active > 0 ? `${active} ${active === 1 ? 'Filter' : 'Filters'}` : 'Filters'}
              <ChevronDown size={16} aria-hidden="true" />
            </button>
          }
        >
          <input type="search" aria-label="Search courses" placeholder="Search by title, code or topic" value={q} onChange={(e) => setQ(e.target.value)} />
          {recordsStatus === 'failed' && (
            <p className={s.source} role="status">Past results could not be loaded, so courses are in code order. You can still plan.</p>
          )}
          {recordsStatus === 'ready' && !anyBacked && (
            <p className={s.source}>
              No recommendations for you yet, so courses are in code order. <Link href="/contribute/">Add a past result</Link>
            </p>
          )}
          {shown === 0 ? (
            <EmptyCard>No courses fit your search and filters.</EmptyCard>
          ) : (
            <div className={s.scroll}>
              {backed.length > 0 && (
                <>
                  <h3 className={s.group}>Counted for past students</h3>
                  {availableRows(backed, 'Counted for past students')}
                </>
              )}
              {rest.length > 0 && (
                <>
                  {anyBacked && <h3 className={s.group}>Other courses</h3>}
                  {availableRows(rest, 'Other courses')}
                </>
              )}
            </div>
          )}
        </PickerCard>

        <PickerCard
          id="yours"
          full
          title="Your courses"
          aside={
            <span className={s.aside} data-testid="host-ects">
              {totals.map((t, i) => (
                <span key={t.semester}>{i > 0 && ' · '}{totals.length > 1 && `S${i + 1}: `}<b>{t.total}</b> of {t.target} ECTS</span>
              ))}
            </span>
          }
        >
          {plan.shortlist.length === 0 ? (
            <EmptyCard>Click the <CirclePlus size={15} role="img" aria-label="plus" /> button to add courses you want to take in Maastricht.</EmptyCard>
          ) : (
            <div className={s.scroll}>
              {model.choices.length > 0 && pickedRows(model.choices, 'First choices')}
              {model.backups.length > 0 && (
                <>
                  <h3 className={s.group}>Backups</h3>
                  {pickedRows(model.backups, 'Backups')}
                </>
              )}
              {outOfSemester.length > 0 && (
                <>
                  <h3 className={s.group}>Outside your semester</h3>
                  {pickedRows(outOfSemester, 'Outside your semester', false)}
                </>
              )}
            </div>
          )}

          {model.choices.length > 0 && messages.length > 0 && (
            <ul className={s.notes} aria-label="Checks">
              {messages.map((m, i) => (
                <li key={`${m.id}-${i}`} className={s[m.level]}>
                  <TriangleAlert size={16} aria-hidden="true" />
                  <span>{m.text}</span>
                </li>
              ))}
            </ul>
          )}
        </PickerCard>
      </div>

      <StepFooter backHref="/setup/" nextHref="/draft/" blockedReason={blocked} />

      <ModuleSheet module={open} records={records} recordsFailed={recordsStatus === 'failed'} picked={open !== null && picked.has(open.code)} onToggle={toggle} onClose={() => setOpen(null)} />
      <Sheet
        open={filtersOpen}
        narrow
        title="Filters"
        onClose={() => setFiltersOpen(false)}
        footer={
          <>
            <button type="button" className="btn quiet" onClick={() => setFilters(NO_FILTERS)}>Reset all filters</button>
            <button type="button" className="btn primary" onClick={() => setFiltersOpen(false)}>View {shown} {shown === 1 ? 'course' : 'courses'}</button>
          </>
        }
      >
        <h3 className={sheet.section}>Period</h3>
        {allowedPeriods.map((p) => (
          <label key={p} className={sheet.option}>
            <input type="checkbox" checked={filters.periods.includes(p)} onChange={() => setFilters({ ...filters, periods: flip(filters.periods, p) })} /> Period {p}
          </label>
        ))}
        <h3 className={sheet.section}>Teaching language</h3>
        {LANGUAGES.map((l) => (
          <label key={l} className={sheet.option}>
            <input type="checkbox" checked={filters.languages.includes(l)} onChange={() => setFilters({ ...filters, languages: flip(filters.languages, l) })} /> {languageName(l)}
          </label>
        ))}
        <h3 className={sheet.section}>Warnings</h3>
        <label className={sheet.option}>
          <input type="checkbox" checked={filters.noWarnings} onChange={() => setFilters({ ...filters, noWarnings: !filters.noWarnings })} /> Hide courses with a warning
        </label>
      </Sheet>
    </>
  );

}
