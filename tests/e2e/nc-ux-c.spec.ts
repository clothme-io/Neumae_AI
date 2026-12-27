import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { enterPreviewCredentials } from './support/account';
import { cloudPage } from './support/surfaces';

async function enterAI(page: Page) {
  await cloudPage(page);
  await page.getByRole('link', { name: 'Log in', exact: true }).first().click();
  await enterPreviewCredentials(page);
  await page.getByRole('button', { name: /Switch workspace/ }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Northstar Studio/ })
    .click();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'AI workspace', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'Artificial intelligence' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Research workspace', exact: true })).toHaveCount(
    0,
  );
  await expect(page.getByRole('heading', { name: 'Continuous learning', exact: true })).toHaveCount(
    0,
  );
}
async function createProject(page: Page) {
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Projects', exact: true })
    .click();
  await page.getByRole('button', { name: 'Create a project', exact: true }).click();
  await expect(
    page.getByRole('option', { name: 'AI research environment', exact: true }),
  ).toHaveCount(0);
  await page.getByLabel('Project name').fill('AI support');
  await page.getByRole('button', { name: 'Create project draft' }).click();
  await expect(page.getByRole('heading', { name: 'AI support' })).toBeVisible();
  await page.getByRole('link', { name: 'AI workspace', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Artificial intelligence' })).toBeVisible();
}
test('training plan records preferences without authorizing compute', async ({ page }) => {
  await enterAI(page);
  await createProject(page);
  await page.getByRole('link', { name: /Train a model/ }).click();
  await page.getByLabel('Training plan name').fill('Help desk fine-tune');
  await page.getByLabel('Environment', { exact: true }).selectOption('Development');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('radio', { name: 'Existing datasets' }).check();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('radio', { name: 'Customer support' }).check();
  await page.getByLabel('Maximum training budget (USD)').fill('-1');
  await page.getByRole('button', { name: 'Review configuration' }).click();
  await expect(
    page.getByText('Enter a positive USD amount with at most two decimal places.'),
  ).toBeVisible();
  await page.getByLabel('Maximum training budget (USD)').fill('50.00');
  await page.getByRole('button', { name: 'Review configuration' }).click();
  await expect(page.getByText('Quote unavailable', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Save training plan' }).click();
  await expect(page.getByRole('heading', { name: 'Help desk fine-tune' })).toBeVisible();
  await expect(page.getByText('Not started', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Evaluation', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Evaluation unavailable' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to AI workspace' }).click();
  await expect(page.getByRole('link', { name: /Help desk fine-tune/ })).toBeVisible();
  await page.getByLabel('Environment', { exact: true }).selectOption('Production');
  await expect(page.getByRole('link', { name: /Help desk fine-tune/ })).toHaveCount(0);
});
test('serving plan has no endpoint or actual usage', async ({ page }) => {
  await enterAI(page);
  await createProject(page);
  await page.getByRole('link', { name: /Serve a model/ }).click();
  await page.getByLabel('Serving plan name').fill('Private endpoint');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Maximum monthly budget (USD)').fill('25');
  await page.getByRole('button', { name: 'Review configuration' }).click();
  await page.getByRole('button', { name: 'Save serving plan' }).click();
  await expect(page.getByRole('heading', { name: 'Private endpoint' })).toBeVisible();
  await page.getByRole('button', { name: 'Endpoint', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Endpoint unavailable' })).toBeVisible();
  await page.getByRole('link', { name: 'View project' }).click();
  await expect(page.getByRole('button', { name: /Private endpoint Plan only/ })).toBeVisible();
});
test('illustrative dashboard and unscoped guest entry', async ({ page }) => {
  await enterAI(page);
  await page.getByRole('link', { name: 'Open example training run' }).click();
  await expect(page.getByRole('heading', { name: 'Example training run' })).toBeVisible();
  await expect(page.getByText('Fictional training dashboard')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual(
    [],
  );
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Example training run' })).toHaveCount(0);
});
