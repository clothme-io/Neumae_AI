import { test, expect } from '@playwright/test';

test('a model visitor can discover the contributor programme and choose a data-only path', async ({
  page,
}) => {
  await page.goto('/labs/models');
  await expect(page.getByRole('heading', { name: 'Model registry' })).toBeVisible();
  await page.getByRole('link', { name: /Text reference/ }).click();
  await expect(page.getByText('Not released', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Become a contributor' }).click();
  await expect(page.getByText('No coding required.', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Explore data contributor application' }).click();
  await expect(page.getByRole('heading', { name: 'Choose a demo identity' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in to demo' })).toHaveAttribute(
    'href',
    '/sign-in?next=contributor&track=data-contributor',
  );
});
