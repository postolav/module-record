'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import s from './ConfirmDialog.module.css';

interface Props {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Native modal dialog: focus is trapped, Escape cancels, focus returns to the opener. */
export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = 'Cancel', onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={s.dialog} aria-labelledby="confirm-title" onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      <h2 id="confirm-title" className={s.title}>{title}</h2>
      <div className={s.body}>{children}</div>
      <div className={s.actions}>
        <button type="button" className="btn quiet" onClick={onCancel}>{cancelLabel}</button>
        <button type="button" className="btn primary" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </dialog>
  );
}
