# Module Record (prototype)

Independent student project. A static web app that helps a Trinity Business student plan, check and draft a Learning
Agreement for Maastricht University SBE. Every course fact carries its source and capture date. Nothing is presented
as approved. Built from the PRD (`Module_Record_PRD.md`), Must Have requirements REQ01–REQ10.

## Run it

```
npm install
npm run dev          # builds the data, then starts Next.js on http://localhost:3000
npm run build        # data + static export into out/ (serve out/ from any static host)
npm start            # preview out/ on http://localhost:4173
npm run typecheck
npm test             # unit tests with coverage (rules must stay at 100% branch coverage)
npm run test:e2e     # Playwright against out/ at 1280 px and 360 px (needs Chrome; run npm run build first)
```

`npm test` pins vitest to the `vmThreads` pool because the default pool crashed on the dev machine.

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

- `src/rules/`: pure functions `courseWarnings` (R1–R5) and `checkPlan` (R6–R10, R8b). No UI.
- `src/state/`: plan reducer, localStorage persistence (`moduleRecord.plan.v1`), step guards.
- `src/app/`: the five screens. `src/lib/copy.ts` holds the only text allowed to use "match", "approved" or "equivalent".

## Not built yet (later backlog)

Contribute screen (REQ12), coordinator questions and rule R11 (REQ13), print view and plan export (REQ19),
decision-record page (REQ17), "What you bring" panel (REQ18), axe accessibility suite (REQ16, partly).
