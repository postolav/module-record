/** Builds out/ against the local database, for tests. Never deploy this build. */
import { spawnSync } from 'node:child_process';

const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH',
};
process.exit(spawnSync('npm run build:site', { shell: true, stdio: 'inherit', env }).status ?? 1);
