'use client';

import Link from 'next/link';
import { useState } from 'react';
import { hostCapturedAt, hostCourses, hostRules } from '../../data';
import { DRAFT_STATEMENT } from '../../lib/copy';
import { displayYear, formatDate } from '../../lib/dates';
import { buildDraftText, draftModel, ectsTotals } from '../../lib/draft';
import { SEMESTER_LABEL } from '../../lib/labels';
import type { ResolvedItem } from '../../rules';
import { useGuard } from '../../state/useGuard';
import { usePlan } from '../../state/PlanProvider';
import { Loading } from '../../components/Loading';
import s from './draft.module.css';

function Rows({ rows }: { rows: ResolvedItem[] }) {
  return (
    <div className={s.scroll}>
      <table className="stack">
        <thead>
          <tr><th>Code</th><th>Title</th><th>ECTS</th><th>Period</th><th>Source</th><th>Captured</th><th>Role</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.course.code}>
              <td data-label="Code">{r.course.code}</td>
              <td data-label="Title">{r.course.name}</td>
              <td data-label="ECTS">{r.course.ects}</td>
              <td data-label="Period">{r.period}</td>
              <td data-label="Source"><a href={r.course.url} target="_blank" rel="noreferrer">Official course page<span className="sr-only"> for {r.course.code}</span></a></td>
              <td data-label="Captured">{formatDate(r.course.capturedAt)}</td>
              <td data-label="Role">{r.item.role === 'choice' ? 'Choice' : 'Backup'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DraftPage() {
  const { ready, allowed } = useGuard(4);
  const { plan } = usePlan();
  const [status, setStatus] = useState('');
  if (!ready || !allowed || !plan.semester || !plan.year) return <Loading />;

  const model = draftModel(plan, hostCourses, hostRules);
  const totals = ectsTotals(plan, model, hostRules);
  const text = buildDraftText(plan, hostCourses, hostRules, hostCapturedAt);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Copied to clipboard.');
    } catch {
      const box = document.getElementById('draft-text') as HTMLTextAreaElement | null;
      box?.closest('details')?.setAttribute('open', '');
      box?.select();
      setStatus('Could not copy automatically. The text is selected below: press Ctrl+C or Cmd+C.');
    }
  }

  return (
    <>
      <h1>Draft Learning Agreement</h1>
      <p className={s.statement} data-testid="draft-statement">{DRAFT_STATEMENT}</p>
      <p className="mute">
        {hostRules.host} · {displayYear(plan.year)} · {SEMESTER_LABEL[plan.semester]}. Course data captured {formatDate(hostCapturedAt)} (
        {hostRules.courseListSource}); registration rules captured {formatDate(hostRules.capturedAt)} ({hostRules.source}).
      </p>

      <h2>Choices</h2>
      <Rows rows={model.choices} />
      <p className={s.totals}>
        {totals.map((t) => (
          <span key={t.semester}>
            {totals.length > 1 ? `${SEMESTER_LABEL[t.semester]}: ` : 'Total: '}
            <b>{t.total}</b> ECTS of {t.target} target
          </span>
        ))}
      </p>

      <h2>Backups</h2>
      {model.backups.length > 0 ? <Rows rows={model.backups} /> : <p className="mute">No Backups listed.</p>}

      <div className={s.actions}>
        <button type="button" className="btn primary" onClick={copy}>Copy as text</button>
        <Link href="/check/" className="btn quiet">Back to Check</Link>
      </div>
      <p role="status" aria-live="polite" className="small">{status}</p>

      <details className={s.preview}>
        <summary>Plain text version</summary>
        <label htmlFor="draft-text" className="sr-only">Draft as plain text</label>
        <textarea id="draft-text" readOnly value={text} rows={14} className={s.textarea} />
      </details>
    </>
  );
}
