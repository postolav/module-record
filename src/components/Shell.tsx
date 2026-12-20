'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { DISCLAIMER } from '../lib/copy';
import { StartOver } from './StartOver';
import s from './Shell.module.css';

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className={s.page}>
      <a className="skip" href="#main">Skip to content</a>
      <header className={s.header}>
        <div className={s.inner}>
          <Link href="/" className={s.brand}>Module Record</Link>
          <Link href="/contribute/" className={s.nav}>Contribute</Link>
        </div>
      </header>
      <main id="main" className={s.main} tabIndex={-1}>{children}</main>
      <footer className={s.footer}>
        <div className={s.inner}>
          <p className="small mute">{DISCLAIMER}</p>
          <div className={s.links}>
            <Link href="/privacy/" className="small">Privacy Policy</Link>
            <StartOver />
          </div>
        </div>
      </footer>
    </div>
  );
}
