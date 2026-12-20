# Module Record (prototype)

Independent student project. A static web app that helps a Trinity Business student pick, check and draft a Learning
Agreement for Maastricht University SBE. Every course fact carries its source and capture date. Nothing is presented
as approved. Built from the PRD (`Module_Record_PRD.md`), Must Have requirements REQ01–REQ10, then reshaped around a
two-card picker.

## Screens

1. **Start**
2. **Trinity modules** (`/setup`): semester, and the third-year modules the student would take at home
3. **Maastricht courses** (`/shortlist`): courses ranked by past students' records, with the plan checks beside the picks
4. **Draft** (`/draft`): the list to copy for the coordinator
5. **Contribute** (`/contribute`): past students record which course replaced which Trinity module, or counted towards a mobility window, and whether it counted

Records drive the ranking in `src/lib/records.ts`: records for the student's own Trinity modules and all mobility-window records are used, pending
ones are ignored, and "Counted for 3 of 4" shows the raw numbers. Records are shared through a Supabase database. Anyone can
read them; adding one needs a sign-in link sent to a tcd.ie address. The plan itself never leaves the browser.

Two more pages: `/signin` (where the emailed link leads) and `/privacy` (the Privacy Policy).

## Run it

```
npm install
npm run dev          # builds the data, then starts Next.js on http://localhost:3000 (needs .env.local for records)
npm run build        # checks the settings, then data + static export into out/
npm start            # preview out/ on http://localhost:4173
npm run typecheck
npm test             # unit tests with coverage (rules must stay at 100% branch coverage)
npm run build:local && npm run test:e2e   # Playwright with a simulated database, at 1280 px and 360 px (needs Chrome)
```

Database tests need Docker Desktop running:

```
npm run db:start     # local Supabase with the migration applied; emails are caught at http://127.0.0.1:54324
npm run test:db      # tries to break the database rules
npm run build:local && npx playwright test -c playwright.live.config.ts   # real sign-in, start to finish
npm run db:stop
```

`npm run build:local` points the site at the local database. Never deploy that build.

`npm test` pins vitest to the `vmThreads` pool because the default pool crashed on the dev machine.

## Set up the real database

1. **Supabase:** create a project in an EU region (Ireland). In **SQL Editor**, run `supabase/migrations/20261220000000_records.sql` once.
2. **Authentication > Hooks:** add a "Before User Created" hook, type Postgres, function `public.only_tcd_emails`.
   Without it, anyone with any email address can sign up.
3. **Authentication > Emails > SMTP settings:** turn on custom SMTP. For Gmail: host `smtp.gmail.com`, port `587`, the Gmail
   address as both sender and username, and an app password (Google Account > Security, needs 2-step verification). Sender name: Module Record.
4. **Authentication > Emails > Templates:** set both **Confirm sign up** and **Magic link** to the subject "Sign in to Module Record"
   and the contents of `supabase/templates/sign_in.html`.
5. **Authentication > Sign In / Providers:** keep Email on with "Confirm email" on, and anonymous sign-ins off.
6. **Authentication > URL Configuration:** set the Site URL to the Vercel address, and add `<vercel address>/signin/` and
   `http://localhost:3000/signin/` to the redirect URLs.
7. **Settings:** copy `.env.example` to `.env.local` and fill in the project URL and the publishable key. Never use the secret key.
8. **Vercel:** import the Git repository, add the same two variables, deploy.
9. **Gmail:** delete sent sign-in emails at least every 30 days, as the Privacy Policy promises.

The time limits in the Privacy Policy are applied by `private.delete_expired()`, which runs every night. Change both together,
and change `POLICY_VERSION` in `src/lib/privacy.ts`. To remove a false record, delete its row in the Supabase Table Editor.

## Data

| File | Role |
|---|---|
| `data/raw/Maastricht_Modules.csv`, `data/raw/TCD_Modules.csv` | Cleaned source CSVs (copies) |
| `data/host_rules.json` | Hand-maintained SBE periods, deadlines, course limits, with source and capture date |
| `data/layers.json` | The four "what a trustworthy plan needs" layers shown on the Start screen |
| `scripts/build-data.ts` | Validates everything with zod, writes `src/data/generated/*.json`. Fails the build on a bad row |

A new academic year or host is a data change: replace the CSVs and update `host_rules.json`.
The build prints a notice (it does not fail) when TCD assessment weights do not add up to 100%.
`scripts/fix-export.ts` runs after `next build` to work around Next 16.5's static-export payload file naming.

## Where the logic lives

- `src/rules/`: pure functions `courseWarnings` (R3–R5) and `checkPlan` (R7, R10). No UI.
- `src/state/`: plan reducer, localStorage persistence (`moduleRecord.plan.v1`), step guards, sign-in session, shared records.
- `supabase/migrations/`: the records table and every access rule.
- `src/components/Picker.tsx`: the card, row, progress bar and footer shared by every step.
- `src/app/`: the five screens. `src/lib/copy.ts` holds the only text allowed to use "match", "approved" or "equivalent".

## Not built yet (later backlog)

Review of new records before they count, coordinator questions and rule R11 (REQ13), print view and plan export (REQ19),
decision-record page (REQ17), "What you bring" panel (REQ18), axe accessibility suite (REQ16, partly).
