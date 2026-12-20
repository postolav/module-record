import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Both values are public by design. What each visitor may do is decided by the database (supabase/migrations).
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Null when the site was built without database settings. Planning still works then. */
export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { detectSessionInUrl: false, storageKey: 'moduleRecord.session' } }) : null;
