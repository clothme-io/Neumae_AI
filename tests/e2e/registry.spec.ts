import { test, expect } from '@playwright/test';
test('registry search, model detail, navigation and theme', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Model registry' })).toBeVisible();
  await expect(page.getByText('Preview data')).toBeVisible();
  await page.getByRole('textbox', { name: 'Search models' }).fill('Code');
  await page.getByRole('button', { name: 'Filter' }).click();
  await expect(page.getByRole('heading', { name: 'Code reference' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Vision reference' })).toHaveCount(0);
  await page.getByRole('link', { name: /Code reference/ }).click();
  await expect(page.getByRole('heading', { name: 'Code reference' })).toBeVisible();
  await expect(page.getByText('Not released', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('link', { name: 'Design system' }).click();
  await expect(page.getByRole('heading', { name: 'Design system' })).toBeVisible();
  await page.getByRole('button', { name: 'Light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});
test('mobile menu and empty result', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/labs/models?q=not-found');
  await expect(page.getByRole('heading', { name: 'No matching models' })).toBeVisible();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('link', { name: 'Design system' })).toBeVisible();
  await page.getByRole('link', { name: 'Design system' }).click();
  await expect(page.getByRole('heading', { name: 'Design system' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
