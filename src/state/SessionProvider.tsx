'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { signInError } from '../lib/authText';
import { POLICY_VERSION } from '../lib/privacy';
import { supabase } from '../lib/supabase';

/** Each action resolves to a message for the person when it failed, or null when it worked. */
type Result = Promise<string | null>;

interface Ctx {
  /** `off` means the site was built without a database. */
  status: 'loading' | 'off' | 'out' | 'in';
  userId: string | null;
  email: string | null;
  requestLink: (email: string) => Result;
  finish: (tokenHash: string) => Result;
  signOut: () => Promise<void>;
  deleteAccount: () => Result;
}

const SessionContext = createContext<Ctx | null>(null);
const OFF = 'Sign-in is not available on this copy of the site.';

/** Sign-in by emailed link. Only Contribute needs it: planning works without an account. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [status, setStatus] = useState<Ctx['status']>('loading');

  useEffect(() => {
    if (!supabase) {
      setStatus('off');
      return;
    }
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user;
      // Keep the same object while the person is the same, so a token refresh does not reload anything.
      setUser((prev) => (u ? (prev?.id === u.id ? prev : { id: u.id, email: u.email ?? '' }) : null));
      setStatus(u ? 'in' : 'out');
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function requestLink(email: string): Result {
    if (!supabase) return OFF;
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: `${window.location.origin}/signin/`,
        // Saved with the account when it is created: which policy they agreed to, and when.
        data: { policy_version: POLICY_VERSION, consented_at: new Date().toISOString() },
      },
    });
    return error ? signInError(error) : null;
  }

  async function finish(tokenHash: string): Result {
    if (!supabase) return OFF;
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
    return error ? signInError(error) : null;
  }

  async function signOut() {
    // This browser only. It also clears the session when the server cannot be reached.
    await supabase?.auth.signOut({ scope: 'local' });
  }

  async function deleteAccount(): Result {
    if (!supabase) return OFF;
    const { error } = await supabase.rpc('delete_my_account');
    if (error) return 'Could not delete your account. Check your connection and try again.';
    await signOut();
    return null;
  }

  return (
    <SessionContext.Provider value={{ status, userId: user?.id ?? null, email: user?.email ?? null, requestLink, finish, signOut, deleteAccount }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): Ctx {
  const c = useContext(SessionContext);
  if (!c) throw new Error('useSession must be used inside SessionProvider');
  return c;
}
