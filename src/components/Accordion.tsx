'use client';

import { ChevronDown } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import s from './Accordion.module.css';

/**
 * A native <details> that opens and closes smoothly. It keeps the browser's
 * keyboard and screen reader behaviour; only the height change is animated.
 * With reduced motion the duration is 0 and it switches instantly.
 */
export function Accordion({
  title,
  children,
  className = s.accordion,
  summaryClassName = s.summary,
  chevron = true,
}: {
  title: ReactNode;
  children: ReactNode;
  className?: string;
  summaryClassName?: string;
  /** Show the chevron. Without it the browser's own marker is used. */
  chevron?: boolean;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const running = useRef<Animation | null>(null);
  const [expanded, setExpanded] = useState(false);

  function toggle(e: React.MouseEvent) {
    e.preventDefault();
    const d = details.current;
    const p = panel.current;
    const i = inner.current;
    if (!d || !p || !i) return;
    const next = !expanded;
    setExpanded(next);

    const from = running.current ? p.getBoundingClientRect().height : next ? 0 : i.offsetHeight;
    running.current?.cancel();
    running.current = null;
    if (next) d.open = true;

    // The duration lives in CSS, where reduced motion sets it to 0.
    const duration = parseFloat(getComputedStyle(p).getPropertyValue('--duration')) || 0;
    if (duration === 0 || typeof p.animate !== 'function') {
      if (!next) d.open = false;
      return;
    }
    const to = next ? i.offsetHeight : 0;
    const anim = p.animate(
      { height: [`${from}px`, `${to}px`], opacity: [from === 0 ? 0 : 1, next ? 1 : 0] },
      { duration, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
    );
    running.current = anim;
    anim.onfinish = () => {
      running.current = null;
      if (!next) d.open = false;
    };
  }

  return (
    <details ref={details} className={`${className} ${s.root}`} data-expanded={expanded || undefined}>
      <summary className={summaryClassName} onClick={toggle}>
        <span>{title}</span>
        {chevron && <ChevronDown className={s.chevron} size={22} aria-hidden="true" />}
      </summary>
      <div ref={panel} className={s.panel}>
        <div ref={inner}>{children}</div>
      </div>
    </details>
  );
}
