import type { Page } from '@playwright/test';

export async function enterPreviewCredentials(page: Page, identity = 'alex') {
  await page.getByLabel('Email address').fill(identity + '@example.test');
  await page.getByLabel('Password').fill('demo-password');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
}
