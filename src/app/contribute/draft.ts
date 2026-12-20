import { recordSchema, type DecisionRecord } from '../../lib/records';

export type Entry = Omit<DecisionRecord, 'id'>;
const KEY = 'moduleRecord.contribution';
const entrySchema = recordSchema.omit({ id: true });

/**
 * The filled-in form, kept while its owner signs in. Phones often reload
 * the page after a visit to the mail app, so the entry has to survive that.
 */
export function readDraft(): Entry | null {
  try {
    const res = entrySchema.safeParse(JSON.parse(window.localStorage.getItem(KEY) ?? 'null'));
    return res.success ? res.data : null;
  } catch {
    return null;
  }
}

export function saveDraft(entry: Entry | null) {
  try {
    if (entry) window.localStorage.setItem(KEY, JSON.stringify(entry));
    else window.localStorage.removeItem(KEY);
  } catch {
    /* storage blocked: the form is still filled in on this page */
  }
}
