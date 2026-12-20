import { describe, expect, it } from 'vitest';
import { addError, isTcdEmail, signInError } from '../../src/lib/authText';

describe('sign-in texts', () => {
  it('accepts tcd.ie addresses only', () => {
    for (const ok of ['ada@tcd.ie', ' Ada.L@TCD.ie ']) expect(isTcdEmail(ok), ok).toBe(true);
    for (const no of ['ada@gmail.com', 'ada@tcd.ie.com', 'ada@nottcd.ie', 'a@b@tcd.ie', '@tcd.ie', '']) expect(isTcdEmail(no), no).toBe(false);
  });
  it('explains each failure', () => {
    expect(signInError({ message: 'only_tcd_emails', status: 403 })).toContain('tcd.ie address');
    expect(signInError({ message: 'x', status: 429 })).toContain('Too many');
    expect(signInError({ message: 'x', code: 'otp_expired', status: 403 })).toContain('no longer works');
    expect(signInError({ message: 'x', code: 'user_banned', status: 403 })).toContain('refused (user_banned)');
    expect(signInError({ message: 'Failed to fetch' })).toContain('connection');
    expect(addError({ message: 'x', code: '23505' }, 'EBC2064')).toContain('already added a result for EBC2064');
    expect(addError({ message: 'record_limit', code: 'P0001' }, 'A')).toContain('15');
    expect(addError({ message: 'x', code: '42501' }, 'A')).toContain('no longer signed in');
    expect(addError({ message: 'Failed to fetch' }, 'A')).toContain('connection');
  });
});
