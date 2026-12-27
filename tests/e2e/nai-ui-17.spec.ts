import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const ai = 'http://127.0.0.1:3002';
const studios = [
  'models',
  'research',
  'weights',
  'training',
  'experiments',
  'evaluation',
  'datasets',
  'compute',
  'proposals',
  'review',
  'releases',
  'contributors',
  'rewards',
  'documentation',
  'settings',
];
test('Open Frontier landing, capitalized wordmark and Shared Success policy', async ({ page }) => {
  await page.goto(ai);
  await expect(
    page.getByRole('heading', { name: 'Intelligence built by the world, for the world.' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Neumae AI home' }).first()).toHaveText('Neumae AI');
  await expect(
    page.getByRole('heading', { name: 'Contributors share in our success.' }),
  ).toBeVisible();
  await expect(page.getByTestId('share-payment')).toHaveText('$12,500');
  await page.getByLabel('Annual eligible distributable surplus (USD)').fill('0');
  await expect(page.getByTestId('share-payment')).toHaveText('$0');
  await page.getByLabel('Total eligible weighted cohort points').fill('0');
  await expect(
    page.getByRole('alert').filter({ hasText: 'no eligible cohort points' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Reset example' }).click();
  await expect(page.getByTestId('share-payment')).toHaveText('$12,500');
  await page.getByRole('link', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(ai + '/login');
  await expect(page.getByText('No credentials are collected', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: 'Explore workspace preview' }).click();
  await expect(
    page.getByRole('heading', { name: 'Developing intelligence, together.' }),
  ).toBeVisible();
});
test('all environment routes, tabs, filters and stable detail routes', async ({ page }) => {
  for (const studio of studios) {
    const response = await page.goto(ai + '/workspace/' + studio);
    expect(response?.status()).toBe(200);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(
      page.getByText(
        'Development preview · No live research execution, publication or financial operations.',
      ),
    ).toBeVisible();
  }
  await page.goto(ai + '/workspace/models');
  await page.getByLabel('Search example records').fill('project 02');
  await expect(page.getByRole('row', { name: /Example project 01/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'Example project 02', exact: true }).click();
  await expect(page).toHaveURL(ai + '/workspace/models/overview/project-02');
  await expect(page.getByRole('heading', { name: 'Example project 02' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Illustrative fixture')).toBeVisible();
  await page.getByRole('link', { name: 'Back to Overview' }).click();
  await page.getByRole('link', { name: 'Checkpoints', exact: true }).click();
  await expect(page).toHaveURL(ai + '/workspace/models/checkpoints');
  await expect(page.getByRole('button', { name: 'Register checkpoint' })).toBeDisabled();
  const unknown = await page.goto(ai + '/workspace/models/unknown');
  expect(unknown?.status()).toBe(404);
});
test('guided and advanced training stay local; public registry stays empty', async ({ page }) => {
  await page.goto(ai + '/workspace/training/guided');
  await page.getByLabel('Model source').selectOption('Train from scratch');
  await page.getByLabel('Method').selectOption('Distillation');
  await expect(page.getByText('Train from scratch', { exact: true }).last()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start training' })).toBeDisabled();
  await page.getByRole('link', { name: 'Advanced setup', exact: true }).click();
  await page.getByLabel('Learning rate').fill('0.002');
  await expect(page.getByText('0.002', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start training' })).toBeDisabled();
  await page.goto(ai + '/models');
  await expect(page.getByRole('heading', { name: 'No published models yet' })).toBeVisible();
});
test('dark and light preferences persist, mobile shell is navigable and accessible', async ({
  page,
}) => {
  await page.goto(ai + '/workspace/rewards/shared-success');
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.getByRole('button', { name: 'Light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page
    .getByRole('navigation', { name: 'Workspace navigation' })
    .getByRole('link', { name: 'Training studio' })
    .click();
  await expect(page).toHaveURL(ai + '/workspace/training');
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
    ).violations,
  ).toEqual([]);
});
