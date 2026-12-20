import type { Metadata } from 'next';
import Link from 'next/link';
import { formatDate } from '../../lib/dates';
import { CONTACT, POLICY_VERSION } from '../../lib/privacy';
import s from './privacy.module.css';

export const metadata: Metadata = { title: 'Privacy Policy: Module Record' };

export default function PrivacyPage() {
  const contact = <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>;
  return (
    <article className={s.page}>
      <h1>Privacy Policy</h1>
      <p className="mute">Last changed {formatDate(POLICY_VERSION)}</p>

      <h2>In short</h2>
      <ul>
        <li>Planning needs no account. Your plan stays in your browser and is never sent to us.</li>
        <li>If you add results from your exchange, we store your tcd.ie email address and the records you add.</li>
        <li>Everyone can see the records. Nobody using the site can see who added them.</li>
        <li>You can delete any record, or your whole account, yourself at any time.</li>
      </ul>

      <h2>Who is responsible</h2>
      <p>
        Module Record is an independent student project run by {CONTACT.name || '[name to be added]'}, who is the data controller. It is not run by Trinity
        College Dublin or Maastricht University. For any question or request about your data, write to {contact}.
      </p>

      <h2>What we store and why</h2>
      <h3>Your account</h3>
      <p>
        Your tcd.ie email address, when your account was created, when you last signed in, and when you agreed to this policy. We use the address to
        email you sign-in links and to make sure that only people with a Trinity address add records. We do not send newsletters.
      </p>
      <h3>Your records</h3>
      <p>
        For each course you add: the year of your exchange, the Maastricht course, what it was meant to count towards at Trinity, and whether it counted.
        We also store which account added it and when. We use records to show later students which courses counted before.
      </p>
      <h3>Technical data</h3>
      <p>
        The companies that run our website and database log technical details of visits, such as IP addresses, to keep their services secure. We use no
        advertising, analytics or tracking.
      </p>

      <h2>Your consent</h2>
      <p>We rely on your consent, and ask for it twice:</p>
      <ul>
        <li>When you ask for a sign-in link, you agree to us storing your email address.</li>
        <li>Each time you click “Add record”, you agree to us storing that record and showing it publicly.</li>
      </ul>
      <p>
        You can withdraw consent at any time on <Link href="/contribute/">Contribute</Link>: remove a single record, or choose “Delete my account and
        records”. This does not affect what we did with the data before then.
      </p>

      <h2>What other people can see</h2>
      <p>
        Anyone can see the year, courses and outcome of each record. The account behind it and the time it was added are never shown. Only a few Trinity
        students go to Maastricht each year, so someone who knows you might still guess that a record is yours. Please keep that in mind before you add one.
      </p>

      <h2>Who handles the data for us</h2>
      <ul>
        <li><b>Supabase</b> hosts the database and sign-in. The database is in the European Union.</li>
        <li><b>Vercel</b> hosts the website.</li>
        <li><b>Google</b> delivers the sign-in emails through a Gmail account used only for this project.</li>
      </ul>
      <p>
        These companies may process some data outside the European Economic Area, under the safeguards in their own data protection terms. We do not sell
        data or share it with anyone else.
      </p>

      <h2>How long we keep it</h2>
      <ul>
        <li><b>Your account:</b> deleted 12 months after you last signed in. An address that was entered but never confirmed is deleted after 7 days.</li>
        <li><b>Your records:</b> deleted 5 years after the exchange year ends.</li>
        <li><b>Sign-in emails:</b> our sent copies are deleted within 30 days.</li>
      </ul>
      <p>
        If your account is deleted because you have not signed in for 12 months, your records stay until their own limit, but nothing links them to you
        any more. From then on we cannot tell which records were yours, so we cannot remove them for you. If you delete the account yourself, your records go with it.
      </p>

      <h2>What is kept in your browser</h2>
      <p>
        Your plan and, if you sign in, what keeps you signed in. If you fill in a record before signing in, your entry is kept until you add it. All three are
        needed for the site to work. “Start over” clears the plan, and “Sign out” clears the other two.
      </p>

      <h2>Your rights</h2>
      <p>
        You can ask for a copy of your data, have it corrected or deleted, limit how it is used, and receive it in a form you can move elsewhere. Write to {contact} and
        we will answer within one month.
      </p>
      <p>
        If you are unhappy with how we handle your data, you can complain to the{' '}
        <a href="https://www.dataprotection.ie" target="_blank" rel="noreferrer">Data Protection Commission</a> in Ireland.
      </p>

      <h2>Changes</h2>
      <p>If this policy changes, we update the date at the top. If a change affects what you agreed to, we ask for your consent again.</p>
    </article>
  );
}
