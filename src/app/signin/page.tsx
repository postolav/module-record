'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSession } from '../../state/SessionProvider';
import { Loading } from '../../components/Loading';
import p from '../../components/Picker.module.css';
import s from '../contribute/contribute.module.css';

/**
 * Where the emailed link leads. The button matters: mail filters open links to scan them,
 * and signing in on page load would let a filter use up the one-time link.
 */
export default function SignInPage() {
  const { finish } = useSession();
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const found = new URLSearchParams(window.location.search).get('token_hash');
    setToken((prev) => prev || (found ?? ''));
    // Take the one-time code out of the address bar and history.
    if (found) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  async function go() {
    if (!token) return;
    setBusy(true);
    setError('');
    const failed = await finish(token);
    if (failed) {
      setError(failed);
      setBusy(false);
    } else router.replace('/contribute/');
  }

  const spent = error.includes('expired');
  if (token === null) return <Loading />;
  return (
    <>
      <div className={p.head}>
        <h1>Finish signing in</h1>
        <p className={p.lead}>
          {token ? 'One more step, then you can add your results. You stay signed in on this browser until you sign out.' : 'This page needs a sign-in link. Ask for one on Contribute.'}
        </p>
      </div>
      <div className={s.actions}>
        {token && !spent && <button type="button" className="btn primary" disabled={busy} onClick={go}>{busy ? 'Signing in…' : 'Finish signing in'}</button>}
        {(!token || error) && <Link href="/contribute/" className="btn primary">Ask for a new link</Link>}
      </div>
      <p role="alert" className={s.error}>{error}</p>
    </>
  );
}
