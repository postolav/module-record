import { expect, test } from '@playwright/test';
import { linkFor, newEmail, sql } from '../db/local';

test('a record added by one person is seen by another, then removed', async ({ page, browser }) => {
  const email = newEmail();
  await page.goto('/contribute/');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Your tcd.ie email').fill(email);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  expect(sql(`select raw_user_meta_data->>'policy_version' from auth.users where email = '${email}'`)).toBe('2026-12-20');

  // A mail filter opening the link must not use it up. The person then opens it in another browser.
  const link = await linkFor(email);
  await fetch(link);
  const other = await (await browser.newContext()).newPage();
  await other.goto(link);
  await other.getByRole('button', { name: 'Finish signing in' }).click();
  await expect(other.getByText(`Signed in as ${email}`)).toBeVisible();
  await other.getByLabel('Year of your exchange').selectOption('2025-26');
  await other.getByLabel('Maastricht course you took').selectOption('EBC2064');
  await other.getByLabel('What it was meant to count towards').selectOption('mobilityWindow');
  await other.getByRole('radio', { name: 'Counted' }).check();
  await other.getByRole('button', { name: 'Add record' }).click();
  await expect(other.getByText('EBC2064 added.')).toBeVisible();

  // The first browser never signed in, and sees it.
  await page.goto('/setup/');
  await page.getByLabel('Semester abroad').selectOption({ label: 'Semester 1' });
  await page.getByRole('button', { name: /^Add BUU33700/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  const backed = page.getByRole('list', { name: 'Counted for past students' });
  await expect(backed.locator('[data-code="EBC2064"]')).toContainText('Counted for 1 of 1');

  await other.reload();
  await other.getByRole('button', { name: 'Remove the EBC2064 record' }).click();
  await expect(other.getByText('No records yet.')).toBeVisible();
  await page.reload();
  await expect(page.getByText(/No recommendations for you yet/)).toBeVisible();

  await other.getByRole('button', { name: 'Delete my account and records' }).click();
  await other.getByRole('button', { name: 'Yes, delete everything' }).click();
  await expect(other.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(sql(`select count(*) from auth.users where email = '${email}'`)).toBe('0');
});
