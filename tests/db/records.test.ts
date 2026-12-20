import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { client, newEmail, signedIn, sql } from './local';

const row = (host_code = 'EBC2064', over = {}) => ({ cohort: '2025-26', host_code, home_code: 'BUU33700', outcome: 'counted', policy_version: '2026-12-20', ...over });
const PUBLIC = 'id,cohort,host_code,home_code,outcome';
type User = Awaited<ReturnType<typeof signedIn>>;
let ann: User;
let bob: User;

beforeAll(async () => {
  [ann, bob] = await Promise.all([signedIn(), signedIn()]);
});
afterAll(() => {
  sql(`delete from public.records; delete from auth.users where email like 't%@tcd.ie';`);
});

describe('signing up', () => {
  it('refuses addresses outside tcd.ie', async () => {
    for (const email of [newEmail('gmail.com'), newEmail('tcd.ie.evil.com'), newEmail('nottcd.ie')]) {
      const { error } = await client().auth.signInWithOtp({ email });
      expect(error?.message, email).toContain('only_tcd_emails');
    }
  });
  it('sends a link to the sign-in page that works once', async () => {
    expect(ann.link.origin + ann.link.pathname).toBe('http://localhost:4173/signin/');
    const { error } = await client().auth.verifyOtp({ token_hash: ann.link.searchParams.get('token_hash') ?? '', type: 'email' });
    expect(error?.code).toBe('otp_expired');
  });
});

describe('visitors', () => {
  it('read the public columns only', async () => {
    const added = await ann.c.from('records').insert(row('EBC2001')).select('id').single();
    expect(added.error).toBeNull();
    const { data, error } = await client().from('records').select(PUBLIC).eq('id', added.data?.id);
    expect(error).toBeNull();
    expect(data).toEqual([{ id: added.data?.id, cohort: '2025-26', host_code: 'EBC2001', home_code: 'BUU33700', outcome: 'counted' }]);
    for (const col of ['user_id', 'created_at', 'policy_version', '*']) {
      for (const c of [client(), bob.c]) expect((await c.from('records').select(col)).error?.code, col).toBe('42501');
    }
    expect((await client().from('records').select('id').order('created_at')).error?.code).toBe('42501');
    expect((await client().from('records').select('id').eq('user_id', ann.id)).error?.code).toBe('42501');
  });
  it('cannot add, change, delete or call the private functions', async () => {
    const c = client();
    expect((await c.from('records').insert(row())).error?.code).toBe('42501');
    expect((await c.from('records').delete().eq('host_code', 'EBC2001')).error?.code).toBe('42501');
    expect((await c.from('records').update({ outcome: 'pending' }).eq('host_code', 'EBC2001')).error?.code).toBe('42501');
    for (const f of ['my_record_ids', 'delete_my_account']) expect((await c.rpc(f)).error?.code, f).toBe('42501');
    expect((await c.rpc('only_tcd_emails', { event: {} })).error?.code).toBe('42501');
    expect((await c.rpc('delete_expired')).error).not.toBeNull();
  });
});

describe('signed-in people', () => {
  it('cannot add as someone else or edit a record', async () => {
    expect((await bob.c.from('records').insert({ ...row(), user_id: ann.id })).error?.code).toBe('42501');
    expect((await ann.c.from('records').update({ outcome: 'pending' }).eq('host_code', 'EBC2001')).error?.code).toBe('42501');
  });
  it('see and delete only their own', async () => {
    const id = (await ann.c.from('records').insert(row('EBC2002')).select('id').single()).data?.id;
    expect((await ann.c.rpc('my_record_ids')).data).toContain(id);
    expect((await bob.c.rpc('my_record_ids')).data).toEqual([]);
    expect((await bob.c.from('records').delete().eq('id', id).select('id')).data).toEqual([]);
    expect((await ann.c.from('records').delete().eq('id', id).select('id')).data).toEqual([{ id }]);
  });
  it('get one record per course, 15 at most, in the right format', async () => {
    const u = await signedIn();
    expect((await u.c.from('records').insert(row('EBC2100'))).error).toBeNull();
    expect((await u.c.from('records').insert(row('EBC2100'))).error?.code).toBe('23505');
    for (const bad of [{ cohort: '2025-27' }, { cohort: 'x' }, { host_code: 'hello' }, { home_code: '<b>' }, { outcome: 'yes' }])
      expect((await u.c.from('records').insert(row('EBC2101', bad))).error?.code, JSON.stringify(bad)).toBe('23514');
    // Sent at the same moment, so the limit must hold under a race too.
    const res = await Promise.all(Array.from({ length: 18 }, (_, i) => u.c.from('records').insert(row(`EBC${3000 + i}`))));
    expect(res.filter((r) => !r.error)).toHaveLength(14);
    expect(res.find((r) => r.error)?.error?.message).toBe('record_limit');
  });
  it('can delete their account and records', async () => {
    const u = await signedIn();
    await u.c.from('records').insert(row('EBC2200'));
    expect((await u.c.rpc('delete_my_account')).error).toBeNull();
    expect(sql(`select count(*) from auth.users where id = '${u.id}'`)).toBe('0');
    expect(sql(`select count(*) from public.records where host_code = 'EBC2200'`)).toBe('0');
    expect((await u.c.from('records').insert(row('EBC2200'))).error).not.toBeNull();
  });
});

describe('daily clean-up', () => {
  it('follows the time limits in the Privacy Policy', async () => {
    const [old, recent] = await Promise.all([signedIn(), signedIn()]);
    await old.c.from('records').insert(row('EBC2300'));
    await recent.c.from('records').insert(row('EBC2301'));
    const y = new Date().getFullYear();
    const past = `${y - 8}-${String((y - 7) % 100).padStart(2, '0')}`;
    await recent.c.from('records').insert(row('EBC2302', { cohort: past }));
    sql(`update auth.users set last_sign_in_at = now() - interval '12 months 1 day' where id = '${old.id}';
         update auth.users set last_sign_in_at = now() - interval '11 months' where id = '${recent.id}';`);
    const typo = newEmail();
    await client().auth.signInWithOtp({ email: typo });
    sql(`update auth.users set created_at = now() - interval '8 days' where email = '${typo}'; select private.delete_expired();`);
    expect(sql(`select count(*) from auth.users where id = '${old.id}' or email = '${typo}'`)).toBe('0');
    expect(sql(`select count(*) from auth.users where id = '${recent.id}'`)).toBe('1');
    // The expired account's record stays, without the link to the person.
    expect(sql(`select host_code, user_id is null from public.records where host_code in ('EBC2300','EBC2301','EBC2302') order by 1`)).toBe('EBC2300|t\nEBC2301|f');
    expect(sql(`select schedule, active from cron.job where jobname = 'delete-expired'`)).toBe('17 3 * * *|t');
  });
});
