/** Whether this is an address the database accepts for signing up. */
export const isTcdEmail = (email: string) => /^[^@\s]+@tcd\.ie$/i.test(email.trim());

interface Failure {
  code?: string;
  message: string;
  status?: number;
}

export function signInError(e: Failure): string {
  if (e.message.includes('only_tcd_emails')) return 'Use your tcd.ie address. Other addresses cannot sign in.';
  if (e.status === 429) return 'Too many sign-in emails were asked for. Wait a few minutes, then try again.';
  if (e.code === 'otp_expired') return 'That code is wrong or no longer works. Use the newest email, or send a new code.';
  if (e.status) return `Sign-in was refused (${e.code ?? e.status}). Try again in a few minutes.`;
  return 'Could not reach the sign-in service. Check your connection and try again.';
}

export function addError(e: Failure, hostCode: string): string {
  if (e.code === '23505') return `You already added a result for ${hostCode}. Remove it first if you want to change it.`;
  if (e.message === 'record_limit') return 'You have reached the limit of 15 records.';
  if (e.code === '42501' || e.code === 'PGRST301' || e.code === 'PGRST303' || e.code === '23503') return 'You are no longer signed in. Sign in again, then add the record.';
  return 'Could not save the record. Check your connection and try again.';
}
