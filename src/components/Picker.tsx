'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { MouseEvent, ReactNode } from 'react';
import { CircleMinus, CirclePlus, ExternalLink } from 'lucide-react';
import { TitleRow } from './Meta';
import s from './Picker.module.css';

export const STEP_COUNT = 3;

/** Title, segmented progress bar and one line of help. `fill` (0 to 1) is how full the current step's segment is. */
export function StepHeader({ step, fill, title, children }: { step: 1 | 2 | 3; fill: number; title: string; children: ReactNode }) {
  return (
    <div className={s.head}>
      <h1>{title}</h1>
      <div className={s.progress}>
        {Array.from({ length: STEP_COUNT }, (_, i) => {
          const part = i + 1 < step ? 1 : i + 1 === step ? Math.min(fill, 1) : 0;
          return (
            <span key={i} className={s.segment} aria-hidden="true">
              <span className={s.fill} style={{ width: `${part * 100}%` }} />
            </span>
          );
        })}
        <span className={s.progressText}>Step {step} of {STEP_COUNT}</span>
      </div>
      <p className={s.lead}>{children}</p>
    </div>
  );
}

export function PickerCard({ id, title, aside, full, children }: { id: string; title: string; aside?: ReactNode; full?: boolean; children: ReactNode }) {
  return (
    <section className={`${s.card} ${full ? s.full : ''}`} aria-labelledby={id}>
      <div className={s.cardHeader}>
        <h2 id={id} className={s.cardTitle}>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function EmptyCard({ children }: { children: ReactNode }) {
  return <div className={s.empty}><p>{children}</p></div>;
}

interface RowProps {
  code: string;
  title: string;
  meta: ReactNode;
  url: string;
  action: 'add' | 'remove';
  onToggle: () => void;
  onOpen: () => void;
  /** Controls under the facts, such as a period picker. */
  extra?: ReactNode;
}

/** One module: click the text for details, the round button to add or remove, the arrow for the official page. */
export function PickRow({ code, title, meta, url, action, onToggle, onOpen, extra }: RowProps) {
  const Icon = action === 'add' ? CirclePlus : CircleMinus;

  function toggle(e: MouseEvent<HTMLButtonElement>) {
    // Keyboard presses have detail 0. This row is about to leave the list, so move focus to its neighbour first.
    if (e.detail === 0) {
      const li = e.currentTarget.closest('li');
      const near = li?.nextElementSibling ?? li?.previousElementSibling;
      near?.querySelector<HTMLElement>('[data-toggle]')?.focus();
    }
    onToggle();
  }

  return (
    <li className={s.row} data-code={code}>
      <div className={s.body}>
        <button type="button" className={s.open} onClick={onOpen} aria-haspopup="dialog">
          <TitleRow code={code} title={title} />
          {meta}
        </button>
        {extra && <div className={s.extra}>{extra}</div>}
      </div>
      <div className={s.actions}>
        <button
          type="button"
          data-toggle
          className={`${s.round} ${s.toggle}`}
          aria-label={`${action === 'add' ? 'Add' : 'Remove'} ${code} ${title}`}
          onClick={toggle}
        >
          <Icon size={22} aria-hidden="true" />
        </button>
        <a href={url} target="_blank" rel="noreferrer" className={s.round} title="Official page" aria-label={`Official page for ${code} (opens in a new tab)`}>
          <ExternalLink size={18} aria-hidden="true" />
        </a>
      </div>
    </li>
  );
}

interface FooterProps {
  backHref: string;
  nextHref: string;
  nextLabel?: string;
  /** When set, Next is disabled and this says why. */
  blockedReason: string | null;
}

export function StepFooter({ backHref, nextHref, nextLabel = 'Next', blockedReason }: FooterProps) {
  const router = useRouter();
  return (
    <div className={s.footer}>
      <p id="next-reason" className={s.reason} aria-live="polite">{blockedReason}</p>
      <Link href={backHref} className={`btn quiet ${s.btnWide}`}>Go back</Link>
      <button
        type="button"
        className={`btn primary ${s.btnWide}`}
        disabled={blockedReason !== null}
        aria-describedby="next-reason"
        onClick={() => router.push(nextHref)}
      >
        {nextLabel}
      </button>
    </div>
  );
}
