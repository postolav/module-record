import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const courses: { code: string; periods: number[] }[] = JSON.parse(readFileSync('src/data/generated/host_courses.json', 'utf8'));
const semester1Count = courses.filter((c) => c.periods.some((p) => p === 1 || p === 2)).length;

test.beforeEach(async ({ page }) => {
  // 20 December 2026, local time. Fixed so deadline messages are repeatable.
  await page.clock.setFixedTime(new Date(2026, 11, 20, 10, 0, 0));
});

async function noHorizontalScroll(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over).toBeLessThanOrEqual(0);
}

async function setup(page: Page, year: '2026–27' | '2027–28', sem: RegExp) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Start my plan' }).click();
  await expect(page).toHaveURL(/\/setup\/?$/);
  await page.getByRole('radio', { name: new RegExp('^' + year) }).check();
  await page.getByRole('radio', { name: sem }).check();
  await page.getByRole('button', { name: 'Next: Shortlist' }).click();
  await expect(page).toHaveURL(/\/shortlist\/?$/);
}

const addChoice = (page: Page, code: string) =>
  page.locator(`[data-code="${code}"]`).getByRole('button', { name: /Add as Choice/ }).click();

test('Start to Draft for 2027–28, Semester 1', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Independent student project. Not academic advice. Not affiliated with TCD or Maastricht University.').first()).toBeVisible();
  await expect(page.getByText('captured 11 September 2026').first()).toBeHidden();
  await page.getByText('What would make a plan trustworthy?').click();
  await expect(page.getByText('captured 11 September 2026').first()).toBeVisible();
  await noHorizontalScroll(page);

  await page.getByRole('link', { name: 'Start my plan' }).click();
  await expect(page.getByRole('button', { name: 'Next: Shortlist' })).toBeDisabled();
  await expect(page.getByLabel('ECTS to aim for in each semester')).toHaveValue('30');
  await expect(page.getByRole('checkbox')).toHaveCount(11);
  for (const box of await page.getByRole('checkbox').all()) await expect(box).toBeChecked();
  await page.getByRole('radio', { name: /2027–28/ }).check();
  await expect(page.getByRole('button', { name: 'Next: Shortlist' })).toBeDisabled();
  await page.getByRole('radio', { name: /Semester 1/ }).check();
  await noHorizontalScroll(page);
  await page.getByRole('button', { name: 'Next: Shortlist' }).click();

  // Shortlist: only Semester 1 courses by default, "N of M".
  await expect(page.getByTestId('count')).toHaveText(`${semester1Count} of ${semester1Count} courses`);
  await expect(page.getByRole('button', { name: 'Next: Check' })).toBeDisabled();
  await page.getByLabel('Search code, title or learning outcome').fill('marketing');
  await expect(page.getByTestId('count')).not.toHaveText(`${semester1Count} of ${semester1Count} courses`);
  await expect(page.getByTestId('count')).toContainText(`of ${semester1Count} courses`);
  await addChoice(page, 'EBC2063');
  await page.getByLabel('Search code, title or learning outcome').fill('');
  await addChoice(page, 'EBC2054');
  await addChoice(page, 'EBC2062');
  await page.locator('[data-code="EBC2064"]').getByRole('button', { name: /Add as Backup/ }).click();

  // Course detail opens in place and shows provenance.
  await page.locator('[data-code="EBC2030"]').getByRole('button', { name: /Details/ }).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText('No learning outcomes published by SBE.').first()).toBeVisible();
  await expect(drawer.getByText('weight not published').first()).toBeVisible();
  await expect(drawer.getByText('None recorded yet.')).toBeVisible();
  await expect(drawer.getByRole('link', { name: /Official course page/ })).toHaveAttribute('href', /code\.unimaas\.nl/);
  await noHorizontalScroll(page);
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();

  await page.getByRole('button', { name: 'Next: Check' }).click();

  // Check: reference dates, ECTS gap, no errors, Next enabled.
  await expect(page.getByText(/2026-27 dates, shown for reference/)).toBeVisible();
  await expect(page.getByText('Plan is 10.5 ECTS below your target (19.5 of 30).')).toBeVisible();
  await expect(page.getByText(/Source: SBE Exchange Guide 2026–27/).first()).toBeVisible();
  await noHorizontalScroll(page);
  await page.getByRole('button', { name: 'Promote to Choice EBC2064' }).click();
  await expect(page.getByText(/Period 1 has 3 courses/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next: Draft' })).toBeDisabled();
  await page.getByRole('button', { name: 'Make Backup EBC2064' }).click();
  await expect(page.getByRole('button', { name: 'Next: Draft' })).toBeEnabled();
  await page.getByRole('button', { name: 'Next: Draft' }).click();

  // Draft
  await expect(page.getByTestId('draft-statement')).toHaveText('This is a draft. No course on this list has been approved by TCD.');
  await expect(page.getByRole('cell', { name: 'EBC2063' }).first()).toBeVisible();
  await noHorizontalScroll(page);
  await page.getByRole('button', { name: 'Copy as text' }).click();
  await expect(page.getByText('Copied to clipboard.')).toBeVisible();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain('This is a draft. No course on this list has been approved by TCD.');
  expect(clip).toContain('Course data captured: 11 September 2026');
  expect(clip).toContain('EBC2063 | Marketing Strategy and Practice | 6.5 ECTS | Period 1');
  expect(clip).toContain('Backups');

  // Saved between visits
  await page.reload();
  await expect(page.getByRole('cell', { name: 'EBC2063' }).first()).toBeVisible();
});

test('2026–27 Semester 1: closed deadlines block the plan', async ({ page }) => {
  await setup(page, '2026–27', /Semester 1/);
  await addChoice(page, 'EBC2063');
  await page.getByRole('button', { name: 'Next: Check' }).click();
  await expect(page.getByText('Registration for Period 1 closed on 15 July 2026.')).toBeVisible();
  await expect(page.getByTestId('deadline-1')).toContainText('Registration closed on 15 July 2026');
  await expect(page.getByRole('button', { name: 'Next: Draft' })).toBeDisabled();
  await expect(page.getByText('Resolve 1 error to continue.')).toBeVisible();
  // Cannot skip ahead
  await page.goto('/draft/');
  await expect(page).toHaveURL(/\/check\/?$/);
  // Removing the course clears the shortlist requirement and sends the student back
  await page.getByRole('link', { name: 'Change the exchange year in Set up' }).click();
  await expect(page).toHaveURL(/\/setup\/?$/);
});

test('2026–27 Semester 2 shows a live countdown', async ({ page }) => {
  await setup(page, '2026–27', /Semester 2/);
  await addChoice(page, 'EBC2088'); // period 5, deadline 21 February 2027
  await page.getByRole('button', { name: 'Next: Check' }).click();
  await expect(page.getByTestId('deadline-5')).toContainText('Register by 21 February 2027 · 63 days left');
  await expect(page.getByText(/Registration for Period 5 closed/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Next: Draft' })).toBeEnabled();
  // Period 4 closed on 29 November 2026
  await page.getByRole('link', { name: 'Shortlist' }).click();
  await addChoice(page, 'EBC2023');
  await page.getByRole('button', { name: 'Next: Check' }).click();
  await expect(page.getByText('Registration for Period 4 closed on 29 November 2026.')).toBeVisible();
});

test('changing semester asks first and keeps courses as Out of semester', async ({ page }) => {
  await setup(page, '2027–28', /Semester 1/);
  await addChoice(page, 'EBC2063');
  await page.getByRole('link', { name: 'Set up' }).click();
  await page.getByRole('radio', { name: /Semester 2/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Change your semester?' });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('radio', { name: /Semester 1/ })).toBeChecked();
  await dialog.getByRole('button', { name: 'Keep current semester' }).click();
  await expect(page.getByRole('radio', { name: /Semester 1/ })).toBeChecked();
  await page.getByRole('radio', { name: /Semester 2/ }).click();
  await dialog.getByRole('button', { name: 'Change semester' }).click();
  await expect(page.getByRole('radio', { name: /Semester 2/ })).toBeChecked();
  await page.getByRole('button', { name: 'Next: Shortlist' }).click();
  await expect(page.getByRole('heading', { name: 'Out of semester' })).toBeVisible();
  await expect(page.getByText('EBC2063 Marketing Strategy and Practice')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next: Check' })).toBeDisabled();
});

test('direct visits are guided back, and Start over clears everything', async ({ page }) => {
  await page.goto('/draft/');
  await expect(page).toHaveURL(/\/setup\/?$/);
  await expect(page.getByRole('navigation', { name: 'Progress' }).getByText('Opens with the pilot')).toBeAttached();

  await setup(page, '2027–28', /Full year/);
  await addChoice(page, 'EBC2063');
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page).toHaveURL(/\/shortlist\/?$/);
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('button', { name: 'Yes, clear my plan' }).click();
  await expect(page).toHaveURL(/localhost:4173\/?$/);
  await page.goto('/shortlist/');
  await expect(page).toHaveURL(/\/setup\/?$/);
  await expect(page.getByRole('radio', { name: /2027–28/ })).not.toBeChecked();
});

test('a corrupt saved plan is ignored', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('moduleRecord.plan.v1', '{"version":1,"oops":'));
  await page.goto('/setup/');
  await expect(page.getByRole('heading', { name: 'Set up your exchange' })).toBeVisible();
  await expect(page.getByRole('radio', { name: /Semester 1/ })).not.toBeChecked();
});
