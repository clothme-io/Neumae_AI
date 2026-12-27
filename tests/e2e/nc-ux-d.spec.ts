import { test, expect, type Page } from '@playwright/test';
import { enterPreviewCredentials } from './support/account';
import { cloudPage } from './support/surfaces';

async function openCatalog(page: Page) {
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
  await page.getByRole('button', { name: 'Create a project', exact: true }).click();
  await page.getByLabel('Project name').fill('Infrastructure demo');
  await page.getByRole('button', { name: 'Create project draft' }).click();
  await page.getByRole('link', { name: 'Infrastructure', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Infrastructure', exact: true })).toBeVisible();
}

// Wait for React-controlled summary, which is stronger than a DOM input value.
// Select the actual project explicitly so the test also works after navigation hydration.
async function enterRequirements(page: Page, name: string, environment = 'Production') {
  const summary = page.locator('.cloud-plan-sidebar');
  await expect(async () => {
    await page
      .getByLabel('Project', { exact: true })
      .selectOption({ label: 'Infrastructure demo' });
    await page.getByLabel('Environment', { exact: true }).selectOption(environment);
    await page.getByLabel('Service name').clear();
    await page.getByLabel('Service name').fill(name);
    await expect(summary.getByText(name, { exact: true })).toBeVisible({ timeout: 1000 });
    await expect(summary.getByText('Infrastructure demo', { exact: true })).toBeVisible({
      timeout: 1000,
    });
  }).toPass({ timeout: 10000 });
}
async function continueToPreferences(page: Page) {
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Configure your preferences' })).toBeVisible();
}

test('catalog filters and compute plans preserve context and never provision', async ({ page }) => {
  await openCatalog(page);
  await page.getByRole('button', { name: 'Networking', exact: true }).click();
  await expect(page.getByText('Private networks', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /Virtual servers/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page.getByLabel('Find a cloud service').fill('GPU');
  await expect(page.getByRole('link', { name: /GPU compute/ })).toBeVisible();
  await page.getByLabel('Find a cloud service').clear();
  await page.getByRole('link', { name: /Virtual servers/ }).click();
  await enterRequirements(page, 'Web server', 'Development');
  await continueToPreferences(page);
  await page.getByRole('button', { name: 'Advanced', exact: true }).click();
  await page.getByLabel('Provider preference').selectOption('Hetzner');
  await page.getByLabel('CPU cores preference').selectOption('4');
  await page.getByLabel('Maximum monthly budget (USD)').fill('25');
  await page.getByRole('button', { name: 'Review configuration' }).click();
  await expect(page.getByText('Quote unavailable', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Save infrastructure plan' }).click();
  await expect(page.getByRole('heading', { name: 'Web server' })).toBeVisible();
  await expect(page.getByText('Not deployed', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Configuration', exact: true }).click();
  await expect(page.getByText('Hetzner', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'View project' }).click();
  await expect(page.getByRole('button', { name: /Web server Plan only/ })).toBeVisible();
});

test('database plans have no active connection or backup', async ({ page }) => {
  await openCatalog(page);
  await page.getByRole('link', { name: /Databases/ }).click();
  await enterRequirements(page, 'Customer records');
  await continueToPreferences(page);
  await page.getByLabel('Maximum monthly budget (USD)').fill('15');
  await page.getByRole('button', { name: 'Review configuration' }).click();
  await page.getByRole('button', { name: 'Save infrastructure plan' }).click();
  await expect(page.getByRole('heading', { name: 'Customer records' })).toBeVisible();
  await page.getByRole('button', { name: 'Backups', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Backups unavailable' })).toBeVisible();
  await page.getByRole('button', { name: 'Connections', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Connections unavailable' })).toBeVisible();
});

test('object storage preferences reset and objects and backups stay unavailable', async ({
  page,
}) => {
  await openCatalog(page);
  await page.getByRole('link', { name: /Object storage/ }).click();
  await enterRequirements(page, 'Private files', 'Development');
  await page.getByRole('radio', { name: 'AI datasets or checkpoints' }).check();
  await continueToPreferences(page);
  await page.getByRole('button', { name: 'Advanced', exact: true }).click();
  await page.getByLabel('Storage preference', { exact: true }).selectOption('500 GB');
  await page.getByRole('button', { name: 'Simple', exact: true }).click();
  await expect(page.getByLabel('Storage preference', { exact: true })).toHaveCount(0);
  await page.getByLabel('Maximum monthly budget (USD)').fill('15');
  await page.getByRole('button', { name: 'Review configuration' }).click();
  await expect(page.getByText('Quote unavailable', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Save infrastructure plan' }).click();
  await expect(page.getByRole('heading', { name: 'Private files' })).toBeVisible();
  await page.getByRole('button', { name: 'Objects', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Objects unavailable' })).toBeVisible();
  await page.getByRole('button', { name: 'Backups', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Backups unavailable' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to infrastructure' }).click();
  await expect(page.getByRole('link', { name: /Private files/ })).toBeVisible();
  await page.getByLabel('Environment', { exact: true }).selectOption('Production');
  await expect(page.getByRole('link', { name: /Private files/ })).toHaveCount(0);
});

test('queue and DNS plans do not create queues or records', async ({ page }) => {
  await openCatalog(page);
  await page.getByRole('link', { name: /Messaging & queues/ }).click();
  await enterRequirements(page, 'Background tasks');
  await continueToPreferences(page);
  await page.getByLabel('Maximum monthly budget (USD)').fill('10');
  await page.getByRole('button', { name: 'Review configuration' }).click();
  await page.getByRole('button', { name: 'Save infrastructure plan' }).click();
  await page.getByRole('button', { name: 'Queues', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Queues unavailable' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to infrastructure' }).click();
  await page.getByRole('button', { name: 'Networking', exact: true }).click();
  await page.getByRole('link', { name: /Domains & DNS/ }).click();
  await enterRequirements(page, 'Website domain');
  await continueToPreferences(page);
  await page.getByLabel('Maximum monthly budget (USD)').fill('10');
  await page.getByRole('button', { name: 'Review configuration' }).click();
  await page.getByRole('button', { name: 'Save infrastructure plan' }).click();
  await page.getByRole('button', { name: 'DNS records', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'DNS records unavailable' })).toBeVisible();
});
