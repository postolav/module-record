'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { addError } from '../lib/authText';
import { POLICY_VERSION } from '../lib/privacy';
import { parseRecords, type DecisionRecord } from '../lib/records';
import { supabase } from '../lib/supabase';
import { useSession } from './SessionProvider';

interface Ctx {
  /** `failed` when past results could not be loaded. The planner works without them. */
  status: 'loading' | 'ready' | 'failed';
  records: DecisionRecord[];
  /** The signed-in person's own records. */
  mine: DecisionRecord[];
  /** Both resolve to a message when they failed, or null when they worked. */
  addRecord: (r: Omit<DecisionRecord, 'id'>) => Promise<string | null>;
  removeRecord: (id: string) => Promise<string | null>;
  reload: () => Promise<void>;
}

const RecordsContext = createContext<Ctx | null>(null);
const COLUMNS = 'id, cohort, hostCode:host_code, homeCode:home_code, outcome';
/** The most rows the API returns at once. */
const PAGE = 1000;

async function fetchAll(): Promise<DecisionRecord[] | null> {
  if (!supabase) return null;
  const out: DecisionRecord[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from('records').select(COLUMNS).order('id').range(from, from + PAGE - 1);
    if (error) return null;
    out.push(...parseRecords(data));
    if (data.length < PAGE) return out;
  }
}

/** Past students' records, shared by everyone through the database. Kept apart from the plan, which stays in the browser. */
export function RecordsProvider({ children }: { children: ReactNode }) {
  const { userId } = useSession();
  const [records, setRecords] = useState<DecisionRecord[]>([]);
  const [status, setStatus] = useState<Ctx['status']>('loading');
  const [mineIds, setMineIds] = useState<Set<string>>(new Set());

  const reload = useCallback(async () => {
    const all = await fetchAll();
    if (all) setRecords(all);
    setStatus(all ? 'ready' : 'failed');
  }, []);
  useEffect(() => { void reload(); }, [reload]);

  useEffect(() => {
    setMineIds(new Set());
    if (!supabase || !userId) return;
    let current = true;
    void supabase.rpc('my_record_ids').then(({ data }) => {
      if (current && Array.isArray(data)) setMineIds((prev) => new Set([...prev, ...(data as string[])]));
    });
    return () => { current = false; };
  }, [userId]);

  async function addRecord(r: Omit<DecisionRecord, 'id'>) {
    if (!supabase) return addError({ message: '' }, r.hostCode);
    const { data, error } = await supabase
      .from('records')
      .insert({ cohort: r.cohort, host_code: r.hostCode, home_code: r.homeCode, outcome: r.outcome, policy_version: POLICY_VERSION })
      .select('id')
      .single();
    if (error) return addError(error, r.hostCode);
    const id = data.id as string;
    setRecords((prev) => [{ ...r, id }, ...prev]);
    setMineIds((prev) => new Set(prev).add(id));
    return null;
  }

  async function removeRecord(id: string) {
    const gone = supabase ? await supabase.from('records').delete().eq('id', id).select('id') : null;
    if (!gone || gone.error) return 'Could not remove the record. Check your connection and try again.';
    // No row back means it was already removed, for example on another device, or that the session ended.
    if (gone.data.length === 0) {
      await reload();
      return 'That record was already removed, or you are no longer signed in.';
    }
    setRecords((prev) => prev.filter((r) => r.id !== id));
    return null;
  }

  return (
    <RecordsContext.Provider value={{ status, records, mine: records.filter((r) => mineIds.has(r.id)), addRecord, removeRecord, reload }}>
      {children}
    </RecordsContext.Provider>
  );
}

export function useRecords(): Ctx {
  const c = useContext(RecordsContext);
  if (!c) throw new Error('useRecords must be used inside RecordsProvider');
  return c;
}
