const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

/** Today in the user's local calendar as YYYY-MM-DD. Never uses toISOString (that is UTC). */
export function localToday(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

function parts(iso: string): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error(`Bad date: ${iso}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** Whole calendar days from a to b (positive when b is later). Date-only, so no DST or timezone drift. */
export function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = parts(a);
  const [by, bm, bd] = parts(b);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

export function formatDate(iso: string): string {
  const [y, m, d] = parts(iso);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "2027-28" -> 2027 */
export function startYear(academicYear: string): number {
  return Number(academicYear.slice(0, 4));
}

/** "2027-28" -> "2027–28" */
export function displayYear(y: string): string {
  return y.replace('-', '–');
}

/** "2026-27" -> "2027-28" */
export function nextYear(y: string): string {
  const s = startYear(y) + 1;
  return `${s}-${String((s + 1) % 100).padStart(2, '0')}`;
}
