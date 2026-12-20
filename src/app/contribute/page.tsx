'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { CircleMinus } from 'lucide-react';
import { homeModules, hostCourses, hostRules } from '../../data';
import { displayYear, startYear } from '../../lib/dates';
import { MOBILITY_WINDOW, OUTCOME_LABEL, replacedText, supportFor, type Outcome } from '../../lib/records';
import { useRecords } from '../../state/RecordsProvider';
import { useSession } from '../../state/SessionProvider';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { TitleRow } from '../../components/Meta';
import { EmptyCard, PickerCard } from '../../components/Picker';
import { readDraft, saveDraft } from './draft';
import { SignInDialog } from './SignInDialog';
import p from '../../components/Picker.module.css';
import s from './contribute.module.css';

/** The current data year and the four before it. */
const COHORTS = Array.from({ length: 5 }, (_, i) => {
  const y = startYear(hostRules.dataYear) - i;
  return `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
});
const OUTCOMES = Object.keys(OUTCOME_LABEL) as Outcome[];
const TONE: Record<Outcome, string | undefined> = { counted: p.good, notCounted: p.weak, pending: '' };

function AddCard({ onNeedSignIn }: { onNeedSignIn: () => void }) {
  const { status: session } = useSession();
  const { records, addRecord } = useRecords();
  const [cohort, setCohort] = useState('');
  const [hostCode, setHostCode] = useState('');
  const [homeCode, setHomeCode] = useState('');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  /** True while the form holds an entry that was filled in before signing in. */
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    const d = readDraft();
    if (!d) return;
    if (COHORTS.includes(d.cohort)) setCohort(d.cohort);
    if (hostCourses.some((c) => c.code === d.hostCode)) setHostCode(d.hostCode);
    if (d.homeCode === MOBILITY_WINDOW || homeModules.some((m) => m.code === d.homeCode)) setHomeCode(d.homeCode);
    setOutcome(d.outcome);
    setWaiting(true);
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!outcome || busy) return;
    const record = { cohort, hostCode, homeCode, outcome };
    if (session !== 'in') {
      saveDraft(record);
      setWaiting(true);
      onNeedSignIn();
      return;
    }
    setBusy(true);
    setStatus('');
    setError('');
    const failed = await addRecord(record);
    setBusy(false);
    if (failed) {
      // The form stays filled in, so nothing has to be typed twice.
      setError(failed);
      return;
    }
    saveDraft(null);
    setWaiting(false);
    const x = supportFor(hostCode, [...records, { ...record, id: 'new' }], [homeCode]);
    if (outcome === 'pending') setStatus(`${hostCode} added. It will affect recommendations once there is a decision.`);
    else if (homeCode === MOBILITY_WINDOW) setStatus(`${hostCode} added. It now affects recommendations for every student.`);
    else setStatus(`${hostCode} added. In place of ${homeCode}, it now shows "Counted for ${x.counted} of ${x.decided}".`);
    // The year stays, because most people add several courses from one exchange.
    setHostCode('');
    setHomeCode('');
    setOutcome(null);
  }

  return (
    <PickerCard id="add" title="Add a course">
      <form className={s.form} onSubmit={submit}>
        {session === 'in' && waiting && <p role="status" className={s.notice}>You are signed in. Check your entry, then click “Add record”.</p>}
        <div className="field">
          <label htmlFor="cohort">Year of your exchange</label>
          <select id="cohort" required value={cohort} onChange={(e) => setCohort(e.target.value)}>
            <option value="" disabled>Choose…</option>
            {COHORTS.map((c) => <option key={c} value={c}>{displayYear(c)}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="host">Maastricht course you took</label>
          <select id="host" required value={hostCode} onChange={(e) => setHostCode(e.target.value)}>
            <option value="" disabled>Choose…</option>
            {hostCourses.map((c) => <option key={c.code} value={c.code}>{c.code} {c.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="home">What it was meant to count towards</label>
          <select id="home" required value={homeCode} onChange={(e) => setHomeCode(e.target.value)}>
            <option value="" disabled>Choose…</option>
            <optgroup label="No specific module">
              <option value={MOBILITY_WINDOW}>Mobility window</option>
            </optgroup>
            <optgroup label="A specific Trinity module">
              {homeModules.map((m) => <option key={m.code} value={m.code}>{m.code} {m.name}</option>)}
            </optgroup>
          </select>
        </div>
        <fieldset>
          <legend>Did it count towards your Trinity degree?</legend>
          <div className={s.options}>
            {OUTCOMES.map((o) => (
              <label key={o}>
                <input type="radio" name="outcome" required checked={outcome === o} onChange={() => setOutcome(o)} /> {OUTCOME_LABEL[o]}
              </label>
            ))}
          </div>
        </fieldset>
        <p id="record-consent" className={s.small}>
          By adding this record you agree to us storing it and showing it to everyone, without your name. <Link href="/privacy/">Privacy Policy</Link>
        </p>
        <button type="submit" className="btn primary" aria-describedby="record-consent" disabled={busy}>{busy ? 'Adding…' : 'Add record'}</button>
        <p role="alert" className={s.error}>{error}</p>
        <p role="status" className={s.status}>{status}</p>
      </form>
    </PickerCard>
  );
}

function MineCard({ onSignIn }: { onSignIn: () => void }) {
  const { status: session } = useSession();
  const { mine, removeRecord } = useRecords();
  const [error, setError] = useState('');
  if (session !== 'in') {
    return (
      <PickerCard id="records" title="Your records">
        <EmptyCard>Added records before? Sign in to see or remove them.</EmptyCard>
        <button type="button" className="btn quiet" onClick={onSignIn}>Sign in</button>
      </PickerCard>
    );
  }
  return (
    <PickerCard id="records" title="Your records" aside={<span className={p.aside}><b>{mine.length}</b> added</span>}>
      {mine.length === 0 ? (
        <EmptyCard>No records yet. The first one you add will appear here.</EmptyCard>
      ) : (
        <div className={p.scroll}>
          <ul className={p.list} aria-labelledby="records">
            {mine.map((r) => (
              <li key={r.id} className={s.record}>
                <div>
                  <TitleRow code={r.hostCode} title={hostCourses.find((c) => c.code === r.hostCode)?.name ?? ''} />
                  <p>
                    <span className={`${p.badge} ${TONE[r.outcome] ?? ''}`}>{OUTCOME_LABEL[r.outcome]}</span>{' '}
                    {replacedText(r.homeCode, homeModules)}, {displayYear(r.cohort)}
                  </p>
                </div>
                <button type="button" className={`${p.round} ${p.toggle}`} aria-label={`Remove the ${r.hostCode} record`} onClick={async () => setError((await removeRecord(r.id)) ?? '')}>
                  <CircleMinus size={22} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p role="alert" className={s.error}>{error}</p>
      <p className={p.source}>Only you can see that these records are yours. You can remove them at any time.</p>
    </PickerCard>
  );
}

function Account() {
  const { email, signOut, deleteAccount } = useSession();
  const { reload } = useRecords();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  return (
    <div className={s.account}>
      <p className={s.small}>Signed in as {email}</p>
      <button type="button" className="btn quiet small" onClick={() => { saveDraft(null); void signOut(); }}>Sign out</button>
      <button type="button" className="btn quiet small" onClick={() => setAsking(true)}>Delete my account and records</button>
      <p role="alert" className={s.error}>{error}</p>
      <ConfirmDialog
        open={asking}
        title="Delete your account?"
        confirmLabel="Yes, delete everything"
        onCancel={() => setAsking(false)}
        onConfirm={async () => {
          setAsking(false);
          const failed = await deleteAccount();
          setError(failed ?? '');
          if (!failed) {
            saveDraft(null);
            await reload();
          }
        }}
      >
        <p>This deletes your email address and every record you added. It cannot be undone.</p>
      </ConfirmDialog>
    </div>
  );
}

export default function ContributePage() {
  const { status } = useSession();
  const [signingIn, setSigningIn] = useState(false);
  return (
    <>
      <div className={p.head}>
        <h1>Share what counted for you</h1>
        <p className={p.lead}>Been to Maastricht? Your results decide which courses the next Trinity student sees first.</p>
      </div>

      {status === 'loading' && <p className="mute" role="status">Loading…</p>}
      {status === 'off' && <EmptyCard>Adding results is not available on this copy of the site.</EmptyCard>}
      {status === 'in' && <Account />}
      {/* The same form before and after signing in, so an entry is never lost. */}
      {(status === 'in' || status === 'out') && (
        <div className={p.grid}>
          <AddCard onNeedSignIn={() => setSigningIn(true)} />
          <MineCard onSignIn={() => setSigningIn(true)} />
        </div>
      )}
      {/* Closes by itself when the link is opened in another tab of this browser. */}
      <SignInDialog open={signingIn && status === 'out'} onClose={() => setSigningIn(false)} />

      <div className={p.footer}>
        <Link href="/shortlist/" className="btn quiet">See the recommendations</Link>
      </div>
    </>
  );
}
