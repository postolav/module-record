import type { Page } from '@playwright/test';

export interface Row {
  id: string;
  cohort: string;
  host_code: string;
  home_code: string;
  outcome: string;
}

/** A stand-in for Supabase, so these tests need no database. The real rules are tested in tests/db and tests/live. */
export class Mock {
  rows: Row[] = [];
  mine = new Set<string>();
  /** Set to make every database call fail, as if it were offline. */
  offline = false;
  emails: { email: string; data: Record<string, string> }[] = [];
  private n = 0;

  seed(host_code: string, home_code: string, outcome: string, times = 1) {
    for (let i = 0; i < times; i++) this.rows.push({ id: this.id(), cohort: '2025-26', host_code, home_code, outcome });
  }
  id = () => `00000000-0000-4000-8000-${String(++this.n).padStart(12, '0')}`;

  async install(page: Page) {
    await page.route('http://127.0.0.1:54321/**', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      const reply = (status: number, body?: unknown) => route.fulfill({ status, headers, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
      if (req.method() === 'OPTIONS') return reply(200);
      if (url.pathname === '/auth/v1/otp') {
        const b = req.postDataJSON();
        this.emails.push({ email: b.email, data: b.data });
        return reply(200, {});
      }
      if (url.pathname === '/auth/v1/verify') {
        const b = req.postDataJSON();
        if (b.email !== 'ada@tcd.ie' || b.token !== '123456') return reply(403, { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' });
        return reply(200, session());
      }
      if (url.pathname === '/auth/v1/logout') return reply(204);
      if (this.offline) return route.abort();
      if (url.pathname === '/rest/v1/rpc/my_record_ids') return reply(200, [...this.mine]);
      if (url.pathname === '/rest/v1/rpc/delete_my_account') {
        this.rows = this.rows.filter((r) => !this.mine.has(r.id));
        this.mine.clear();
        return reply(204);
      }
      if (req.method() === 'GET')
        return reply(200, this.rows.map(({ host_code, home_code, ...r }) => ({ ...r, hostCode: host_code, homeCode: home_code })));
      if (req.method() === 'POST') {
        const b = req.postDataJSON();
        if (this.rows.some((r) => this.mine.has(r.id) && r.host_code === b.host_code)) return reply(409, { code: '23505', message: 'duplicate key' });
        const row: Row = { id: this.id(), cohort: b.cohort, host_code: b.host_code, home_code: b.home_code, outcome: b.outcome };
        this.rows.push(row);
        this.mine.add(row.id);
        return reply(201, { id: row.id });
      }
      const id = url.searchParams.get('id')?.replace('eq.', '') ?? '';
      const gone = this.mine.has(id) && this.rows.some((r) => r.id === id);
      this.rows = this.rows.filter((r) => !(gone && r.id === id));
      return reply(200, gone ? [{ id }] : []);
    });
  }
}

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
function session() {
  const exp = 4102444800; // 2100
  const user = { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'ada@tcd.ie', app_metadata: {}, user_metadata: {}, created_at: '2026-12-20T10:00:00Z' };
  return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, exp })}.c2ln`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user };
}

export async function signIn(page: Page) {
  await page.goto('/contribute/');
  await page.getByRole('button', { name: 'Sign in' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Your tcd.ie email').fill('ada@tcd.ie');
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Email me a code' }).click();
  await dialog.getByLabel('Code from the email').fill('123456');
  await dialog.getByRole('button', { name: 'Sign in' }).click();
  await page.getByText('Signed in as ada@tcd.ie').waitFor();
}
