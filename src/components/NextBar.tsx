'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import s from './NextBar.module.css';

interface Props {
  backHref?: string;
  nextHref: string;
  nextLabel: string;
  /** When set, Next is disabled and this says why. */
  blockedReason?: string | null;
}

export function NextBar({ backHref, nextHref, nextLabel, blockedReason }: Props) {
  const router = useRouter();
  return (
    <div className={s.bar}>
      {backHref ? <Link href={backHref} className="btn quiet">Back</Link> : <span />}
      <div className={s.right}>
        {blockedReason && <p id="next-reason" className={s.reason} aria-live="polite">{blockedReason}</p>}
        <button
          type="button"
          className="btn primary"
          disabled={!!blockedReason}
          aria-describedby={blockedReason ? 'next-reason' : undefined}
          onClick={() => router.push(nextHref)}
        >
          {nextLabel}
        </button>
      </div>
    </div>
  );
}
