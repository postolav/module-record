import { recordSchema, type DecisionRecord } from '../../lib/records';

export type Entry = Omit<DecisionRecord, 'id'>;
const KEY = 'moduleRecord.contribution';
const entrySchema = recordSchema.omit({ id: true });

/**
 * The filled-in form, kept while its owner signs in. The emailed link opens a new tab,
 * so the form has to survive outside the page it was typed into.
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
