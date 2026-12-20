import { ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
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

/** Icon-only link button to the module's page on the web. Opens in a new tab. */
export function WebLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="btn quiet icon" aria-label={`${label} (opens in a new tab)`} title={label}>
      <ExternalLink size={18} aria-hidden="true" />
    </a>
  );
}
