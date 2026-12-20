import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

/** The local stack from `npm run db:start`. These values are the same on every machine and are not secret. */
export const URL_ = 'http://127.0.0.1:54321';
export const KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
const MAIL = 'http://127.0.0.1:54324/api/v1';

export const client = () => createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false } });

/** Runs SQL as the database owner. */
export const sql = (q: string) =>
  execFileSync('docker', ['exec', '-i', 'supabase_db_module-record', 'psql', '-U', 'postgres', '-d', 'postgres', '-XAtq', '-v', 'ON_ERROR_STOP=1'], { input: q, encoding: 'utf8' }).trim();

export const newEmail = (domain = 'tcd.ie') => `t${Date.now()}${Math.random().toString(36).slice(2, 8)}@${domain}`;

/** The sign-in link in the newest email to this address. */
export async function linkFor(email: string): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const found = (await (await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json()) as { messages: { ID: string }[] };
    const id = found.messages[0]?.ID;
    if (id) {
      const { HTML } = (await (await fetch(`${MAIL}/message/${id}`)).json()) as { HTML: string };
      const href = /href="([^"]+)"/.exec(HTML)?.[1];
      if (href) return href.replace(/&amp;/g, '&');
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`no email for ${email}`);
}

export async function signedIn(email = newEmail()) {
  const c = client();
  const sent = await c.auth.signInWithOtp({ email, options: { emailRedirectTo: 'http://localhost:4173/signin/' } });
  if (sent.error) throw sent.error;
  const link = new URL(await linkFor(email));
  const { data, error } = await c.auth.verifyOtp({ token_hash: link.searchParams.get('token_hash') ?? '', type: 'email' });
  if (error || !data.user) throw error ?? new Error('no user');
  return { c, id: data.user.id, email, link };
}
