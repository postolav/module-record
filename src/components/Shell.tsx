'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { DISCLAIMER } from '../lib/copy';
import { Stepper } from './Stepper';
import { StartOver } from './StartOver';
import s from './Shell.module.css';

export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className={s.header}>
        <div className={s.inner}>
          <Link href="/" className={s.brand}>Module Record</Link>
        </div>
      </header>
      <Stepper />
      <main id="main" className={s.main} tabIndex={-1}>{children}</main>
      <footer className={s.footer}>
        <div className={s.inner}>
          <p className="small mute">{DISCLAIMER}</p>
          <StartOver />
        </div>
      </footer>
    </>
  );
}
