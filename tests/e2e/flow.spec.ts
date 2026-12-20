import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { Mock, signIn } from './mock';

const courses: { code: string; periods: number[] }[] = JSON.parse(readFileSync('src/data/generated/host_courses.json', 'utf8'));
const semester1 = courses.filter((c) => c.periods.some((p) => p === 1 || p === 2));

let db: Mock;
test.beforeEach(async ({ page }) => {
  db = new Mock();
  await db.install(page);
  // 20 December 2026, local time. Fixed so the date is repeatable.
  await page.clock.setFixedTime(new Date(2026, 11, 20, 10, 0, 0));
});

async function noHorizontalScroll(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over).toBeLessThanOrEqual(0);
}

const card = (page: Page, name: string) => page.getByRole('region', { name });
const add = (page: Page, code: string) => page.getByRole('button', { name: new RegExp(`^Add ${code}`) }).click();
const next = (page: Page) => page.getByRole('button', { name: 'Next' });

/** Step 1 with one Trinity module, then on to step 2. */
async function setup(page: Page, semester: string, home = 'BUU33700') {
  await page.goto('/setup/');
  await page.getByLabel('Semester abroad').selectOption({ label: semester });
  await add(page, home);
  await next(page).click();
  await expect(page).toHaveURL(/\/shortlist\/?$/);
}

async function contribute(page: Page, host: string, home: string, outcome: string) {
  await page.getByLabel('Year of your exchange').selectOption('2025-26');
  await page.getByLabel('Maastricht course you took').selectOption(host);
  await page.getByLabel('What it was meant to count towards').selectOption(home);
  await page.getByRole('radio', { name: outcome }).check();
  await page.getByRole('button', { name: 'Add record' }).click();
}

test('Start to Draft, Semester 1', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('This is an independent student project illustrating module selection that is informed by archive data. Not academic advice. Not affiliated with TCD or Maastricht University.').first()).toBeVisible();
  await noHorizontalScroll(page);
  await page.getByRole('link', { name: 'Start my plan' }).click();

  // Step 1: Trinity modules
  await expect(page.getByRole('heading', { name: 'Select your home modules' })).toBeVisible();
  await expect(page.getByText('Step 1 of 3')).toBeVisible();
  await expect(page.getByText('Choose a semester to see your Trinity modules.')).toBeVisible();
  await expect(next(page)).toBeDisabled();
  await page.getByLabel('Semester abroad').selectOption({ label: 'Semester 1' });
  await expect(card(page, 'Available modules').locator('[data-code]')).toHaveCount(11);
  await expect(page.getByText('Add at least one Trinity module.')).toBeVisible();
  await add(page, 'BUU33700');
  await add(page, 'BUU33590');
  await expect(card(page, 'Your modules').locator('[data-code]')).toHaveCount(2);
  await expect(card(page, 'Available modules').locator('[data-code]')).toHaveCount(9);
  await expect(page.getByTestId('home-ects')).toHaveText('10 of 30 ECTS');
  await page.getByRole('button', { name: /^Remove BUU33590/ }).click();
  await expect(page.getByTestId('home-ects')).toHaveText('5 of 30 ECTS');
  await noHorizontalScroll(page);
  await next(page).click();

  // Step 2: every semester 1 course, in code order, because there are no records
  const available = card(page, 'Available modules');
  await expect(available.locator('[data-code]')).toHaveCount(semester1.length);
  await expect(available.getByText(/No recommendations for you yet/)).toBeVisible();
  await expect(next(page)).toBeDisabled();
  await page.getByRole('searchbox', { name: 'Search courses' }).fill('marketing');
  expect(await available.locator('[data-code]').count()).toBeLessThan(semester1.length);
  await add(page, 'EBC2063');
  await page.getByRole('searchbox', { name: 'Search courses' }).fill('');
  await add(page, 'EBC2054');
  await add(page, 'EBC2062');
  await expect(page.getByTestId('host-ects')).toHaveText('19.5 of 30 ECTS');
  await expect(page.getByText('Plan is 10.5 ECTS below your target (19.5 of 30).')).toBeVisible();
  await expect(next(page)).toBeEnabled();

  // A course can be kept as a backup, which leaves it out of the ECTS total
  await add(page, 'EBC2064');
  await expect(page.getByTestId('host-ects')).toHaveText('26 of 30 ECTS');
  await page.getByRole('button', { name: 'Make backup EBC2064' }).click();
  await expect(page.getByTestId('host-ects')).toHaveText('19.5 of 30 ECTS');
  await noHorizontalScroll(page);

  // Details open in place
  await available.locator('[data-code="EBC2030"]').getByRole('button').first().click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText('None recorded yet.')).toBeVisible();
  await expect(sheet.getByText('None published.')).toBeVisible();
  await expect(sheet.getByText(/weight not published/).first()).toBeVisible();
  await expect(sheet.getByRole('link', { name: /Official page/ })).toHaveAttribute('href', /code\.unimaas\.nl/);
  await noHorizontalScroll(page);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await next(page).click();

  // Step 3: draft
  await expect(page.getByRole('heading', { name: 'Your draft is ready' })).toBeVisible();
  await expect(page.getByTestId('draft-statement')).toHaveText('This is a draft. No course on this list has been approved by TCD.');
  await noHorizontalScroll(page);
  await page.getByRole('button', { name: 'Copy as text' }).click();
  await expect(page.getByRole('button', { name: 'Copied to clipboard' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy as text' })).toBeVisible({ timeout: 6000 });
  await expect(page.locator('#draft-text')).toBeHidden();
  await page.getByText('Show the text version').click();
  await expect(page.locator('#draft-text')).toBeVisible();
  await page.getByText('Show the text version').click();
  await expect(page.locator('#draft-text')).toBeHidden();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain('This is a draft. No course on this list has been approved by TCD.');
  expect(clip).toContain('BUU33700 | Contemporary Marketing Management | 5 ECTS');
  expect(clip).toContain('EBC2063 | Marketing Strategy and Practice | 6.5 ECTS | Period 1');
  expect(clip).toMatch(/Backups\r?\nEBC2064/);

  // Saved between visits
  await page.reload();
  await expect(card(page, 'Your Maastricht courses').getByText('EBC2063').first()).toBeVisible();
});

test('records from Contribute rank the courses', async ({ page }) => {
  db.seed('EBC2064', 'BUU33700', 'counted');
  db.seed('EBC2064', 'BUU33700', 'notCounted');
  db.seed('EBC2054', 'BUU33590', 'counted'); // replaces a module this student does not pick
  db.seed('EBC2063', 'BUU33700', 'pending');
  await signIn(page);
  await expect(page.getByText('No records yet. The first one you add will appear here.')).toBeVisible();
  await page.getByRole('button', { name: 'Add record' }).click();
  await expect(card(page, 'Your records').getByRole('listitem')).toHaveCount(0);
  await expect(page.getByText('By adding this record you agree')).toBeVisible();

  await contribute(page, 'EBC2064', 'BUU33700', 'Counted');
  await expect(page.getByText('EBC2064 added. In place of BUU33700, it now shows "Counted for 2 of 3".')).toBeVisible();
  await contribute(page, 'EBC2063', 'BUU33700', 'Counted');
  // Only the person's own records are listed, not the four others
  await expect(card(page, 'Your records').getByRole('listitem')).toHaveCount(2);
  await contribute(page, 'EBC2063', 'BUU33700', 'Counted');
  await expect(page.getByText('You already added a result for EBC2063.')).toBeVisible();
  await expect(page.getByLabel('Maastricht course you took')).toHaveValue('EBC2063');
  await noHorizontalScroll(page);

  await setup(page, 'Semester 1');
  const backed = page.getByRole('list', { name: 'Counted for past students' });
  await expect(backed.locator('[data-code]')).toHaveCount(2);
  await expect(backed.locator('[data-code]').nth(0)).toContainText('Counted for 1 of 1');
  await expect(backed.locator('[data-code]').nth(1)).toContainText('Counted for 2 of 3');
  await expect(page.getByRole('list', { name: 'Other courses' }).locator('[data-code]').first()).not.toContainText('Counted for');
  await backed.locator('[data-code="EBC2064"]').getByRole('button').first().click();
  await expect(page.getByRole('dialog').getByText(/in place of Contemporary Marketing Management \(2025–26\)/)).toHaveCount(3);
  await page.getByRole('button', { name: 'Close' }).click();
  await noHorizontalScroll(page);

  // Removing a record takes the recommendation away again; the Start screen counts what is left
  await page.getByRole('link', { name: 'Contribute' }).click();
  await page.getByRole('button', { name: 'Remove the EBC2063 record' }).click();
  await expect(card(page, 'Your records').getByRole('listitem')).toHaveCount(1);
  await page.getByRole('link', { name: 'See the recommendations' }).click();
  await expect(backed.locator('[data-code]')).toHaveCount(1);
  await page.getByRole('link', { name: 'Module Record' }).click();
  await expect(page.getByText('past TCD decisions').locator('..').locator('..')).toContainText('4');
});

test('a mobility-window record counts for a student with any module', async ({ page }) => {
  await signIn(page);
  await contribute(page, 'EBC2064', 'mobilityWindow', 'Counted');
  await expect(page.getByText('EBC2064 added. It now affects recommendations for every student.')).toBeVisible();
  await expect(card(page, 'Your records').getByRole('listitem')).toContainText('as part of a mobility window, 2025–26');
  await noHorizontalScroll(page);

  await setup(page, 'Semester 1', 'BUU33590');
  const backed = page.getByRole('list', { name: 'Counted for past students' });
  await expect(backed.locator('[data-code]')).toHaveCount(1);
  await expect(backed.locator('[data-code="EBC2064"]')).toContainText('Counted for 1 of 1');
  await backed.locator('[data-code="EBC2064"]').getByRole('button').first().click();
  await expect(page.getByRole('dialog').getByText(/as part of a mobility window \(2025–26\)/)).toBeVisible();
});

test('filters narrow the list and can be reset', async ({ page }) => {
  await setup(page, 'Semester 1');
  const rows = card(page, 'Available modules').locator('[data-code]');
  await page.getByRole('button', { name: 'Filters' }).click();
  await page.getByRole('checkbox', { name: 'Period 1' }).check();
  const n = semester1.filter((c) => c.periods.includes(1)).length;
  await page.getByRole('button', { name: `View ${n} courses` }).click();
  await expect(rows).toHaveCount(n);
  await page.getByRole('button', { name: '1 Filter' }).click();
  await page.getByRole('button', { name: 'Reset all filters' }).click();
  await page.keyboard.press('Escape');
  await expect(rows).toHaveCount(semester1.length);
});

test('changing semester asks first and keeps the courses', async ({ page }) => {
  await setup(page, 'Semester 1');
  await add(page, 'EBC2063');
  await page.getByRole('link', { name: 'Go back' }).click();
  const semester = page.getByLabel('Semester abroad');
  await semester.selectOption({ label: 'Semester 2' });
  const dialog = page.getByRole('dialog', { name: 'Change your semester?' });
  await dialog.getByRole('button', { name: 'Keep current semester' }).click();
  await expect(semester).toHaveValue('semester1');
  await semester.selectOption({ label: 'Semester 2' });
  await dialog.getByRole('button', { name: 'Change semester' }).click();
  await expect(semester).toHaveValue('semester2');
  await add(page, 'BUU33710');
  await next(page).click();
  await expect(page.getByRole('list', { name: 'Outside your semester' }).locator('[data-code="EBC2063"]')).toBeVisible();
  await expect(next(page)).toBeDisabled();
});

test('keyboard: adding a module moves focus to the next row', async ({ page }) => {
  await page.goto('/setup/');
  await page.getByLabel('Semester abroad').selectOption({ label: 'Semester 1' });
  const rows = card(page, 'Available modules').locator('[data-code]');
  const second = await rows.nth(1).getAttribute('data-code');
  await rows.nth(0).locator('[data-toggle]').focus();
  await page.keyboard.press('Enter');
  await expect(rows).toHaveCount(10);
  await expect(page.locator(`[data-code="${second}"] [data-toggle]`)).toBeFocused();
});

test('direct visits are guided back, and Start over clears the plan but not the records', async ({ page }) => {
  await page.goto('/draft/');
  await expect(page).toHaveURL(/\/setup\/?$/);
  await signIn(page);
  await contribute(page, 'EBC2063', 'BUU33700', 'Counted');
  await expect(page.getByText('EBC2063 added.')).toBeVisible();
  await setup(page, 'Full year');
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page).toHaveURL(/\/shortlist\/?$/);
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('button', { name: 'Yes, clear my plan' }).click();
  await expect(page).toHaveURL(/localhost:4173\/?$/);
  await page.goto('/shortlist/');
  await expect(page).toHaveURL(/\/setup\/?$/);
  await expect(page.getByLabel('Semester abroad')).toHaveValue('');
  await page.goto('/contribute/');
  await expect(card(page, 'Your records').getByRole('listitem')).toHaveCount(1);
});

test('corrupt saved data is ignored', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('moduleRecord.plan.v1', '{"version":1,"oops":');
    localStorage.setItem('moduleRecord.session', '{"oops":');
  });
  await page.goto('/setup/');
  await expect(page.getByRole('heading', { name: 'Select your home modules' })).toBeVisible();
  await page.goto('/contribute/');
  await expect(card(page, 'Your records').getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('the trust accordion opens and closes', async ({ page }) => {
  await page.goto('/');
  const summary = page.getByText('What would make a plan trustworthy?');
  const list = page.locator('ol').first();
  await expect(list).toBeHidden();
  await summary.click();
  await expect(list).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What TCD has accepted before in this app' })).toBeVisible();
  await page.waitForTimeout(400);
  expect(await list.evaluate((el) => el.closest('details')?.open)).toBe(true);
  await summary.click();
  await expect(list).toBeHidden();
});

test('Add record asks a signed-out person to sign in, and keeps the entry', async ({ page }) => {
  await page.goto('/contribute/');
  // An unfinished form is completed first, before any sign-in
  await page.getByRole('button', { name: 'Add record' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await contribute(page, 'EBC2064', 'BUU33700', 'Counted');
  const dialog = page.getByRole('dialog', { name: 'Sign in to add your results' });
  await expect(dialog).toBeVisible();
  expect(db.rows).toHaveLength(0);
  await noHorizontalScroll(page);

  const send = dialog.getByRole('button', { name: 'Email me a code' });
  const email = dialog.getByLabel('Your tcd.ie email');
  await email.fill('ada@tcd.ie');
  await send.click();
  expect(db.emails).toHaveLength(0); // the box is not ticked
  await dialog.getByRole('checkbox', { name: /storing my email address/ }).check();
  await email.fill('ada@gmail.com');
  await send.click();
  await expect(dialog.getByText('Use your tcd.ie address.')).toBeVisible();
  expect(db.emails).toHaveLength(0);
  await email.fill('Ada@tcd.ie');
  await send.click();
  const codeStep = page.getByRole('dialog', { name: 'Enter your code' });
  await expect(codeStep).toBeVisible();
  expect(db.emails[0]).toMatchObject({ email: 'ada@tcd.ie', data: { policy_version: '2026-12-20' } });

  // A wrong code says so, and a new one can be sent
  const code = codeStep.getByLabel('Code from the email');
  await code.fill('999 999');
  await expect(code).toHaveValue('999999');
  await codeStep.getByRole('button', { name: 'Sign in' }).click();
  await expect(codeStep.getByText('That code is wrong or no longer works.')).toBeVisible();
  await codeStep.getByRole('button', { name: 'Send a new code' }).click();
  await expect(codeStep.getByText('New code sent.')).toBeVisible();
  expect(db.emails).toHaveLength(2);
  await noHorizontalScroll(page);

  // A phone reloads the page while the person is in their mail app: the entry and the code still work
  await page.reload();
  await expect(page.getByLabel('Maastricht course you took')).toHaveValue('EBC2064');
  await page.getByRole('button', { name: 'Add record' }).click();
  await dialog.getByRole('button', { name: 'I already have a code' }).click();
  await expect(dialog.getByText('Enter your tcd.ie email first.')).toBeVisible();
  await email.fill('ada@tcd.ie');
  await dialog.getByRole('button', { name: 'I already have a code' }).click();
  await code.fill('123456');
  await codeStep.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(db.emails).toHaveLength(2);

  await expect(page.getByText('You are signed in. Check your entry')).toBeVisible();
  await page.getByRole('button', { name: 'Add record' }).click();
  await expect(page.getByText('EBC2064 added.')).toBeVisible();

  // Still signed in later, with no modal and an empty form
  await page.reload();
  await expect(page.getByText('Signed in as ada@tcd.ie')).toBeVisible();
  await expect(page.getByLabel('Maastricht course you took')).toHaveValue('');
  await contribute(page, 'EBC2063', 'BUU33700', 'Counted');
  await expect(page.getByText('EBC2063 added.')).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('planning works while the database is unreachable, and a failed add keeps the form', async ({ page }) => {
  await signIn(page);
  db.offline = true;
  await contribute(page, 'EBC2064', 'BUU33700', 'Counted');
  await expect(page.getByText('Could not save the record.')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByLabel('Maastricht course you took')).toHaveValue('EBC2064');
  await setup(page, 'Semester 1');
  await expect(page.getByText('Past results could not be loaded, so courses are in code order.')).toBeVisible({ timeout: 15_000 });
  await add(page, 'EBC2063');
  await expect(next(page)).toBeEnabled();
});

test('signing out and deleting the account', async ({ page }) => {
  db.seed('EBC2054', 'BUU33700', 'counted');
  await signIn(page);
  await contribute(page, 'EBC2064', 'BUU33700', 'Counted');
  await expect(card(page, 'Your records').getByRole('listitem')).toHaveCount(1);
  await page.reload();
  await expect(card(page, 'Your records').getByRole('listitem')).toHaveCount(1);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(card(page, 'Your records').getByRole('button', { name: 'Sign in' })).toBeVisible();
  await signIn(page);
  await page.getByRole('button', { name: 'Delete my account and records' }).click();
  await page.getByRole('button', { name: 'Yes, delete everything' }).click();
  await expect(card(page, 'Your records').getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(db.rows.map((r) => r.host_code)).toEqual(['EBC2054']);
});

test('the Privacy Policy is linked in the footer', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy Policy' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy Policy' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'postolav@tcd.ie' }).first()).toBeVisible();
  await noHorizontalScroll(page);
});
