'use client';

import Link from 'next/link';
import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { homeModules, hostCapturedAt, hostCourses, hostRules } from '../../data';
import { DRAFT_STATEMENT } from '../../lib/copy';
import { formatDate } from '../../lib/dates';
import { buildDraftText, draftModel, ectsTotals } from '../../lib/draft';
import { SEMESTER_LABEL } from '../../lib/labels';
import { homePicks } from '../../lib/progress';
import type { ResolvedItem } from '../../rules';
import { usePlan } from '../../state/PlanProvider';
import { useGuard } from '../../state/useGuard';
import { Accordion } from '../../components/Accordion';
import { Loading } from '../../components/Loading';
import { HomeMeta, HostMeta, TitleRow } from '../../components/Meta';
import { PickerCard, StepHeader } from '../../components/Picker';
import p from '../../components/Picker.module.css';
import s from './draft.module.css';

function Courses({ rows, label }: { rows: ResolvedItem[]; label: string }) {
  return (
    <ul className={s.plain} aria-label={label}>
      {rows.map((r) => (
        <li key={r.course.code}>
          <TitleRow code={r.course.code} title={r.course.name} />
          <HostMeta course={{ ...r.course, periods: [r.period] }} />
          <a href={r.course.url} target="_blank" rel="noreferrer">
            Official course page<span className="sr-only"> for {r.course.code} (opens in a new tab)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function DraftPage() {
  const { ready, allowed } = useGuard(3);
  const { plan } = usePlan();
  const [status, setStatus] = useState('');
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!ready || !allowed || !plan.semester) return <Loading />;

  const picks = homePicks(plan, homeModules);
  const model = draftModel(plan, hostCourses, hostRules);
  const totals = ectsTotals(plan, model, hostRules);
  const text = buildDraftText(plan, hostCourses, hostRules, hostCapturedAt, picks);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('');
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2400);
    } catch {
      const box = document.getElementById('draft-text') as HTMLTextAreaElement | null;
      const details = box?.closest('details');
      if (details && !details.open) details.querySelector('summary')?.click();
      box?.select();
      setStatus('Could not copy automatically. The text is selected below: press Ctrl+C or Cmd+C.');
    }
  }

  return (
    <>
      <StepHeader step={3} fill={1} title="Your draft is ready">
        {hostRules.host}, {SEMESTER_LABEL[plan.semester]}
      </StepHeader>

      <div className={s.done}>
        <h2>Take this to your coordinator</h2>
        <p className="mute">
          <span data-testid="draft-statement">{DRAFT_STATEMENT}</span> Your coordinator decides what counts towards your degree.
        </p>
        <button type="button" className={`btn primary ${s.copy}`} data-copied={copied || undefined} onClick={copy}>
          <span className={s.label} aria-hidden={copied}>Copy as text</span>
          <span className={s.label} aria-hidden={!copied}>
            <Check size={18} strokeWidth={3} className={s.check} aria-hidden="true" /> Copied to clipboard
          </span>
        </button>
        <p role="status" className={status ? s.status : 'sr-only'}>{copied ? 'Copied to clipboard.' : status}</p>
      </div>

      <div className={p.grid}>
        <PickerCard full id="home" title="Your Trinity modules" aside={<span className={p.aside}><b>{picks.reduce((n, m) => n + m.ects, 0)}</b> ECTS</span>}>
          <div className={p.scroll}>
            <ul className={s.plain} aria-labelledby="home">
              {picks.map((m) => (
                <li key={m.code}>
                  <TitleRow code={m.code} title={m.name} />
                  <HomeMeta module={m} />
                </li>
              ))}
            </ul>
          </div>
        </PickerCard>
        <PickerCard
          id="host"
          full
          title="Your Maastricht courses"
          aside={<span className={p.aside}><b>{totals.reduce((n, t) => n + t.total, 0)}</b> of {totals.reduce((n, t) => n + t.target, 0)} ECTS</span>}
        >
          <div className={p.scroll}>
            <Courses rows={model.choices} label="First choices" />
            {model.backups.length > 0 && (
              <>
                <h3 className={p.group}>Backups</h3>
                <Courses rows={model.backups} label="Backups" />
              </>
            )}
          </div>
        </PickerCard>
      </div>

      <p className={s.source}>
        Course data captured {formatDate(hostCapturedAt)} ({hostRules.courseListSource}). Registration rules captured{' '}
        {formatDate(hostRules.capturedAt)} ({hostRules.source}).
      </p>
      <Accordion title="Show the text version" className={s.text} summaryClassName={s.textSummary} chevron={false}>
        <label htmlFor="draft-text" className="sr-only">Draft as plain text</label>
        <textarea id="draft-text" readOnly value={text} rows={14} />
      </Accordion>

      <div className={p.footer}>
        <p className={p.reason}>Back from your exchange? Your results help the next student.</p>
        <Link href="/shortlist/" className={`btn quiet ${p.btnWide}`}>Go back</Link>
        <Link href="/contribute/" className={`btn ${p.btnWide}`}>Contribute</Link>
      </div>
    </>
  );
}
