/** Stops a public build that would ship a Privacy Policy without a responsible person, or without its database. */
import { existsSync } from 'node:fs';
import { CONTACT } from '../src/lib/privacy';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

const missing = [
  ...(!CONTACT.name.trim() ? ['CONTACT.name in src/lib/privacy.ts'] : []),
  ...(!CONTACT.email.trim() ? ['CONTACT.email in src/lib/privacy.ts'] : []),
  ...['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'].filter((k) => !process.env[k]).map((k) => `${k} (in .env.local, or in Vercel's settings)`),
];
if (/^sb_secret_/.test(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '')) missing.push('a publishable key: the one set is a SECRET key, which must never be in a website');
if (/\/\/(127\.0\.0\.1|localhost)\b/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '')) missing.push('your real Supabase URL and key: .env.local points at the local test database (for a test build, use npm run build:local)');
if (missing.length > 0) {
  console.error(`Build stopped. Still needed:\n${missing.map((m) => `  - ${m}`).join('\n')}`);
  process.exit(1);
}
