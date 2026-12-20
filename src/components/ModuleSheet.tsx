'use client';

import { ArrowLeft, CalendarDays, CircleMinus, CirclePlus, Coins, ExternalLink, GraduationCap, Languages } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { homeModules, hostCourses, hostRules } from '../data';
import { displayYear, formatDate } from '../lib/dates';
import { OUTCOME_LABEL, replacedText, type DecisionRecord, type Outcome } from '../lib/records';
import type { HomeModule, HostCourse } from '../lib/schemas';
import { courseWarnings } from '../rules';
import { languageName, TitleRow } from './Meta';
import s from './ModuleSheet.module.css';

interface Props {
  /** The module to show, or null when closed. */
  module: HomeModule | HostCourse | null;
  records?: DecisionRecord[];
  recordsFailed?: boolean;
  picked: boolean;
  onToggle: (code: string) => void;
  onClose: () => void;
}

const TONE: Record<Outcome, string> = { counted: s.good ?? '', notCounted: s.weak ?? '', pending: '' };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={s.section}>
      <h3 className={s.heading}>{title}</h3>
      {children}
    </section>
  );
}

function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className={s.stat}>
      <span className={s.statLabel}><span aria-hidden="true" style={{ display: 'inline-flex' }}>{icon}</span>{label}</span>
      <span className={s.statValue}>{value}</span>
    </div>
  );
}

/** Full details for a Trinity module or a Maastricht course. */
export function ModuleSheet({ module: m, records = [], recordsFailed = false, picked, onToggle, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const open = m !== null;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const host = m && 'periods' in m ? m : null;
  const home = m && !host ? (m as HomeModule) : null;
  const warnings = host ? courseWarnings(host, hostCourses, hostRules).filter((w) => w.id !== 'R4') : [];
  const past = host ? records.filter((r) => r.hostCode === host.code) : [];
  const Toggle = picked ? CircleMinus : CirclePlus;

  return (
    <dialog
      ref={ref}
      className={s.modal}
      aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      {m && (
        <div className={s.scroll}>
          <header className={s.header}>
            <button type="button" className={`${s.round} ${s.back}`} aria-label="Close" onClick={onClose}>
              <ArrowLeft size={18} aria-hidden="true" />
            </button>
            <div className={s.title} id={titleId}><TitleRow code={m.code} title={m.name} /></div>
            <div className={s.controls}>
              <button
                type="button"
                className={`${s.round} ${s.add}`}
                aria-label={`${picked ? 'Remove' : 'Add'} ${m.code} ${m.name}`}
                onClick={() => onToggle(m.code)}
              >
                <Toggle size={22} aria-hidden="true" />
              </button>
              <a href={m.url} target="_blank" rel="noreferrer" className={s.round} title="Official page" aria-label={`Official page for ${m.code} (opens in a new tab)`}>
                <ExternalLink size={18} aria-hidden="true" />
              </a>
            </div>
          </header>

          <div className={s.body}>
            <div className={s.stats}>
              <Stat icon={<Coins size={13} />} label="Credits" value={`${m.ects} ECTS`} />
              {host && <Stat icon={<Languages size={13} />} label="Language" value={host.language.map(languageName).join(', ') || 'Not listed'} />}
              <Stat
                icon={<CalendarDays size={13} />}
                label={host ? (host.periods.length > 1 ? 'Periods' : 'Period') : 'Semester'}
                value={host ? host.periods.join(', ') : (home as HomeModule).term.replace(/^./, (c) => c.toUpperCase())}
              />
              <Stat icon={<GraduationCap size={13} />} label="Level" value={`EQF ${m.eqfLevel}`} />
            </div>

            {warnings.length > 0 && (
              <Section title="Worth checking">
                <ul className={s.past}>{warnings.map((w) => <li key={w.id}><span className={s.warn}>{w.text}</span></li>)}</ul>
              </Section>
            )}

            {host && (
              <Section title="Past students">
                {past.length === 0 ? <p>{recordsFailed ? 'Past results could not be loaded.' : 'None recorded yet.'}</p> : (
                  <ul className={s.past}>
                    {past.map((r) => (
                      <li key={r.id}>
                        <span className={`${s.badge} ${TONE[r.outcome]}`}>{OUTCOME_LABEL[r.outcome]}</span>
                        {replacedText(r.homeCode, homeModules)} ({displayYear(r.cohort)})
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            )}

            {m.description && (
              <Section title="Description">
                {m.description.split(/\n+/).map((para, i) => <p key={i}>{para}</p>)}
              </Section>
            )}

            <Section title="Intended learning outcomes">
              {m.learningOutcomes.length > 0 ? (
                <ol className={s.outcomes}>
                  {m.learningOutcomes.map((o, i) => (
                    <li key={i}><span className={s.number} aria-hidden="true">{i + 1}</span><span>{o}</span></li>
                  ))}
                </ol>
              ) : <p>None published.</p>}
            </Section>

            <Section title="Assessment">
              {m.assessment.length > 0 ? (
                <ul className={s.list}>
                  {m.assessment.map((a) => (
                    <li key={a.label}>
                      <span>{a.label}</span>
                      {a.weight === 'notPublished'
                        ? <span className={`${s.value} ${s.quiet}`}>weight not published</span>
                        : <span className={s.value}>{a.weight}%</span>}
                    </li>
                  ))}
                </ul>
              ) : <p>None published.</p>}
            </Section>

            <p className={s.note}>
              {host
                ? `${host.exchangeEligible ? 'Listed as open' : 'Not listed as open'} to exchange students on the ${hostRules.courseListSource}, captured ${formatDate(m.capturedAt)}.`
                : `Trinity module outline, captured ${formatDate(m.capturedAt)}.`}
            </p>
          </div>
        </div>
      )}
    </dialog>
  );
}
