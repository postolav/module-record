'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { isTcdEmail } from '../../lib/authText';
import { useSession } from '../../state/SessionProvider';
import { Sheet } from '../../components/Sheet';
import s from './contribute.module.css';

/** Asks for a tcd.ie address and consent to store it, then emails a sign-in link. */
export function SignInDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { requestLink } = useSession();
  const [email, setEmail] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!isTcdEmail(email)) {
      setError('Use your tcd.ie address. Other addresses cannot sign in.');
      return;
    }
    setBusy(true);
    setError('');
    const failed = await requestLink(email);
    setBusy(false);
    if (failed) setError(failed);
    else setSentTo(email.trim());
  }

  return (
    <Sheet narrow open={open} onClose={onClose} title={sentTo ? 'Check your email' : 'Sign in to add your results'}>
      {sentTo ? (
        <div className={s.form}>
          <p role="status" className={s.text}>We sent a sign-in link to <b>{sentTo}</b>. It works for one hour. If it is not there in a few minutes, look in your junk folder.</p>
          <button type="button" className="btn quiet" onClick={() => setSentTo('')}>Use another address or send again</button>
        </div>
      ) : (
        <form className={s.form} onSubmit={submit}>
          <p className={s.text}>We email you a one-time link. You stay signed in on this browser.</p>
          <div className="field">
            <label htmlFor="email">Your tcd.ie email</label>
            <input id="email" type="email" required autoFocus autoComplete="email" placeholder="name@tcd.ie" value={email} aria-describedby="signin-error" onChange={(e) => setEmail(e.target.value)} />
          </div>
          <label className={s.consent}>
            <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>I agree to Module Record storing my email address so I can sign in, as the <Link href="/privacy/" target="_blank">Privacy Policy</Link> explains.</span>
          </label>
          <button type="submit" className="btn primary" disabled={busy}>{busy ? 'Sending…' : 'Email me a sign-in link'}</button>
          <p id="signin-error" role="alert" className={s.error}>{error}</p>
        </form>
      )}
    </Sheet>
  );
}
