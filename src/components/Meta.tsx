import { CalendarDays, Coins, Languages } from 'lucide-react';
import type { ReactNode } from 'react';
import type { HomeModule, HostCourse } from '../lib/schemas';
import s from './Meta.module.css';

/** Code pill followed by a bold title. */
export function TitleRow({ code, title }: { code: string; title: string }) {
  return (
    <span className={s.title}>
      <span className={s.pill}>{code}</span>
      <b>{title}</b>
    </span>
  );
}

/** A row of small icon-led facts under a title. */
export function MetaRow({ children }: { children: ReactNode }) {
  return <span className={s.row}>{children}</span>;
}

export function MetaItem({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className={s.item}>
      <span className={s.icon} aria-hidden="true">{icon}</span>
      {children}
    </span>
  );
}

const names = new Intl.DisplayNames(['en'], { type: 'language' });
export function languageName(code: string): string {
  try {
    return names.of(code) ?? code;
  } catch {
    return code;
  }
}

export function HomeMeta({ module: m }: { module: HomeModule }) {
  return (
    <MetaRow>
      <MetaItem icon={<Coins size={15} />}>{m.ects} ECTS</MetaItem>
      <MetaItem icon={<CalendarDays size={15} />}>{m.term.charAt(0).toUpperCase() + m.term.slice(1)}</MetaItem>
    </MetaRow>
  );
}

/** `lead` goes before the facts (the past-student badge), `children` after them. */
export function HostMeta({ course: c, lead, children }: { course: HostCourse; lead?: ReactNode; children?: ReactNode }) {
  return (
    <MetaRow>
      {lead}
      <MetaItem icon={<Coins size={15} />}>{c.ects} ECTS</MetaItem>
      {c.language.length > 0 && <MetaItem icon={<Languages size={15} />}>{c.language.map(languageName).join(', ')}</MetaItem>}
      <MetaItem icon={<CalendarDays size={15} />}>{c.periods.length > 1 ? 'Periods' : 'Period'} {c.periods.join(', ')}</MetaItem>
      {children}
    </MetaRow>
  );
}
