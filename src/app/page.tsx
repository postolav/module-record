'use client';

import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';
import { Accordion } from '../components/Accordion';
import { earliestDate, hostCourses, hostCapturedAt, latestDate, layers, tcdModules } from '../data';
import { formatDate } from '../lib/dates';
import { START_NOTE } from '../lib/copy';
import { usePlan } from '../state/PlanProvider';
import { useRecords } from '../state/RecordsProvider';
import s from './start.module.css';

const STATUS = {
  public: 'public',
  publicDated: 'public, dated',
  inApp: 'in this app',
  atTcd: 'at TCD',
} as const;

function datasetDates(d: 'host' | 'tcd' | 'both' | null): string[] {
  const tcdDates = tcdModules.map((m) => m.capturedAt);
  const tcd = earliestDate(tcdDates) === latestDate(tcdDates)
    ? `Trinity module outlines captured ${formatDate(latestDate(tcdDates))}`
    : `Trinity module outlines captured ${formatDate(earliestDate(tcdDates))} to ${formatDate(latestDate(tcdDates))}`;
  const host = `SBE Exchange Bachelor Courses list captured ${formatDate(hostCapturedAt)}`;
  // The host-only card names the list in its own text, so it shows no date line.
  return d === 'both' ? [host, tcd] : d === 'tcd' ? [tcd] : [];
}

export default function StartPage() {
  const { plan, dispatch } = usePlan();
  const { records, status } = useRecords();
  const decisions = layers.decisionsRecorded + records.filter((r) => r.outcome !== 'pending').length;
  return (
    <div className={s.page}>
      {/* <p className="mute small">Trinity Business → Maastricht University SBE · outgoing exchange</p> */}
      <h1>Plan your Learning Agreement</h1>
      <p>
       Pick your exchange semester, shortlist modules, check the list against  published limits, then take a draft to your coordinator. Every fact shows where it came from and when it was captured.
      </p>
      <div className={s.note} role="note">
        <TriangleAlert className={s.noteIcon} size={22} aria-hidden="true" />
        <p>{START_NOTE}</p>
      </div>

      <div className={s.figs}>
        <div className={s.stat}>
          <b className={s.num}>{hostCourses.length}</b>
          <span className={s.cap}><strong>Maastricht modules</strong> for exchange students</span>
        </div>
        <div className={s.stat}>
          <b className={s.num}>{tcdModules.length}</b>
          <span className={s.cap}><strong>Trinity modules</strong> in the dataset</span>
        </div>
        <div className={s.stat}>
          <b className={`${s.num} ${decisions === 0 ? s.zero : ''}`}>{status === 'ready' ? decisions : '–'}</b>
          <span className={s.cap}><strong>past TCD decisions</strong> on record</span>
        </div>
      </div>

      <Accordion title="What would make a plan trustworthy?">
      <ol className={s.layers}>
        {layers.layers.map((l) => (
          <li key={l.n} className={`${s.layer} ${l.status === 'inApp' ? s.gap : ''}`}>
            <span className={s.k} aria-hidden="true">{l.n}</span>
            <div>
              <h3>
                {l.title} <span className={s.status}>{STATUS[l.status]}</span>
              </h3>
              <p>{l.body}</p>
              {datasetDates(l.dataset).map((t) => (
                <p key={t} className="small mute">{t}</p>
              ))}
              {l.status === 'inApp' && status === 'ready' && (
                <p className="small mute">{decisions} {decisions === 1 ? 'decision' : 'decisions'} recorded so far.</p>
              )}
            </div>
          </li>
        ))}
      </ol>
      </Accordion>

      <div className={s.cta}>
      <Link href="/setup/" className="btn primary" onClick={() => dispatch({ type: 'start' })}>
        {plan.started ? 'Continue my plan' : 'Start my plan'}
      </Link>
      </div>
    </div>
  );
}
