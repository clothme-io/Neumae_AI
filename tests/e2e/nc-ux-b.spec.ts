import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { enterPreviewCredentials } from './support/account';
import { cloudPage } from './support/surfaces';

async function openProjects(page: Page) {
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
    .getByRole('link', { name: 'Projects', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'Projects', exact: true })).toBeVisible();
}
test('create a project and save a service plan in a selected environment', async ({ page }) => {
  await openProjects(page);
  await page.getByRole('button', { name: 'Create a project', exact: true }).click();
  await page.getByLabel('Project name').fill('My AI project');
  await page.getByLabel('Monthly budget (USD)').fill('-1');
  await page.getByRole('button', { name: 'Create project draft' }).click();
  await expect(
    page.getByText('Enter a positive USD amount with at most two decimal places.'),
  ).toBeVisible();
  await page.getByLabel('Monthly budget (USD)').fill('75.00');
  await page.getByRole('button', { name: 'Create project draft' }).click();
  await expect(page.getByRole('heading', { name: 'My AI project' })).toBeVisible();
  await page.getByLabel('Environment', { exact: true }).selectOption('Development');
  await page.getByRole('button', { name: 'Add service', exact: true }).click();
  await page.getByRole('link', { name: /Create a database/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Maximum monthly budget (USD)').fill('10.00');
  await page.getByRole('button', { name: 'Review configuration' }).click();
  await page.getByRole('button', { name: 'Save service plan' }).click();
  await expect(page.getByRole('heading', { name: 'My AI project' })).toBeVisible();
  await expect(page.getByLabel('Environment', { exact: true })).toHaveValue('Development');
  await page.getByRole('button', { name: /Create a database Plan only/ }).click();
  await expect(page.getByText('Not deployed', { exact: true })).toBeVisible();
  await page.getByLabel('Environment', { exact: true }).selectOption('Production');
  await expect(page.getByRole('heading', { name: 'No services in production' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to projects' }).click();
  await page.getByLabel('Search projects').fill('does not exist');
  await expect(page.getByRole('heading', { name: 'No matching projects' })).toBeVisible();
});
test('example topology, service inspection and mobile accessibility', async ({ page }) => {
  await openProjects(page);
  await page.getByRole('button', { name: 'Open example project' }).click();
  await expect(page.getByRole('heading', { name: 'Customer Assistant' })).toBeVisible();
  await expect(page.getByText('$41.80', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Database Example service/ }).click();
  await expect(page.getByRole('heading', { name: 'Database', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Backups', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Backups unavailable' })).toBeVisible();
  await page.getByRole('button', { name: 'Services', exact: true }).click();
  await page.getByRole('button', { name: 'Activity', exact: true }).click();
  await expect(page.getByText('Example project opened')).toBeVisible();
  await page.getByRole('button', { name: 'Visual', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual(
    [],
  );
});
test('direct project routes do not expose another workspace or persisted preview data', async ({
  page,
}) => {
  await openProjects(page);
  await page.getByRole('button', { name: 'Open example project' }).click();
  await expect(page.getByRole('heading', { name: 'Customer Assistant' })).toBeVisible();
  // The preview session itself is memory-only. Switching scope clears drafts, and
  // reloading a private route must return to sign-in rather than restore a project.
  await page.getByRole('button', { name: /Switch workspace/ }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Personal workspace/ })
    .click();
  await page.getByRole('button', { name: /Switch workspace/ }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Northstar Studio/ })
    .click();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Projects', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'No projects yet' })).toBeVisible();
  await page.getByRole('button', { name: 'Open example project' }).click();
  await expect(page.getByRole('heading', { name: 'Customer Assistant' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Customer Assistant' })).toHaveCount(0);
  await enterPreviewCredentials(page);
  await page.getByRole('button', { name: /Switch workspace/ }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Northstar Studio/ })
    .click();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Projects', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'No projects yet' })).toBeVisible();
});
