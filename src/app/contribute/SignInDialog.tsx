'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { isTcdEmail } from '../../lib/authText';
import { useSession } from '../../state/SessionProvider';
import { Sheet } from '../../components/Sheet';
import s from './contribute.module.css';

const WRONG_ADDRESS = 'Use your tcd.ie address. Other addresses cannot sign in.';

/**
 * Asks for a tcd.ie address and consent to store it, emails a code, then takes the code.
 * A code and not a link: university mail filters can open links, which uses up a one-time link.
 */
export function SignInDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { requestCode, confirmCode } = useSession();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [said, setSaid] = useState('');

  async function send() {
    setBusy(true);
    setError('');
    setSaid('');
    const failed = await requestCode(email);
    setBusy(false);
    if (failed) setError(failed);
    return !failed;
  }

  async function submitEmail(e: FormEvent) {
    e.preventDefault();
    if (!isTcdEmail(email)) setError(WRONG_ADDRESS);
    else if (await send()) setStep('code');
  }

  function haveCode() {
    if (!isTcdEmail(email)) {
      setError('Enter your tcd.ie email first.');
      return;
    }
    setError('');
    setStep('code');
  }

  async function submitCode(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSaid('');
    const failed = await confirmCode(email, code);
    setBusy(false);
    if (failed) {
      setError(failed);
      return;
    }
    // The page closes this modal once the session starts. Leave it ready for the next time.
    setStep('email');
    setCode('');
    onClose();
  }

  return (
    <Sheet narrow open={open} onClose={onClose} title={step === 'code' ? 'Enter your code' : 'Sign in to add your results'}>
      {step === 'code' ? (
        <form key="code" className={s.form} onSubmit={submitCode}>
          <p className={s.text}>Use the code from the newest email to <b>{email.trim()}</b>. It can take a few minutes, and may be in your junk folder.</p>
          <div className="field">
            <label htmlFor="code">Code from the email</label>
            <input
              id="code"
              type="text"
              className={s.code}
              required
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              // Supabase can be set to send 6 to 10 digits.
              pattern="[0-9]{6,10}"
              title="The digits from the email"
              value={code}
              aria-describedby="signin-error"
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 10))}
            />
          </div>
          <button type="submit" className="btn primary" disabled={busy}>{busy ? 'One moment…' : 'Sign in'}</button>
          <p id="signin-error" role="alert" className={s.error}>{error}</p>
          <p role="status" className={s.error} style={{ color: 'inherit' }}>{said}</p>
          <div className={s.actions}>
            <button
              type="button"
              className="btn quiet small"
              disabled={busy}
              onClick={async () => {
                if (!(await send())) return;
                setCode('');
                setSaid('New code sent. Older codes no longer work.');
              }}
            >
              Send a new code
            </button>
            <button type="button" className="btn quiet small" disabled={busy} onClick={() => { setStep('email'); setCode(''); setError(''); setSaid(''); }}>Use another address</button>
          </div>
        </form>
      ) : (
        <form key="email" className={s.form} onSubmit={submitEmail}>
          <p className={s.text}>We email you a code, so there is no password. You stay signed in on this browser.</p>
          <div className="field">
            <label htmlFor="email">Your tcd.ie email</label>
            <input id="email" type="email" required autoFocus autoComplete="email" placeholder="name@tcd.ie" value={email} aria-describedby="signin-error" onChange={(e) => setEmail(e.target.value)} />
          </div>
          <label className={s.consent}>
            <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>I agree to Module Record storing my email address so I can sign in, as the <Link href="/privacy/" target="_blank">Privacy Policy</Link> explains.</span>
          </label>
          <button type="submit" className="btn primary" disabled={busy}>{busy ? 'Sending…' : 'Email me a code'}</button>
          <p id="signin-error" role="alert" className={s.error}>{error}</p>
          {/* For phones that reload the page while the person is in their mail app. */}
          <div className={s.actions}><button type="button" className="btn quiet small" disabled={busy} onClick={haveCode}>I already have a code</button></div>
        </form>
      )}
    </Sheet>
  );
}
