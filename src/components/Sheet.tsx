'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import s from './Sheet.module.css';

interface Props {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  narrow?: boolean;
  children: ReactNode;
}

/** Native modal dialog: focus is trapped, Escape and a click outside close it, focus returns to the opener. */
export function Sheet({ open, title, onClose, footer, narrow, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`${s.sheet} ${narrow ? s.narrow : ''}`}
      aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      {open && (
        <>
          <div className={s.head}>
            <h2 id={id} className={s.title}>{title}</h2>
            <button type="button" className={s.close} aria-label="Close" onClick={onClose}><X size={20} aria-hidden="true" /></button>
          </div>
          <div className={s.body}>{children}</div>
          {footer && <div className={s.foot}>{footer}</div>}
        </>
      )}
    </dialog>
  );
}
