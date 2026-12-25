import { enterPreviewCredentials } from './support/account';
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function enterLabs(page: Page, identity: string) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Log in', exact: true }).first().click();
  await enterPreviewCredentials(page, identity);
  await page.waitForURL('**/labs');
}

for (const role of [
  {
    identity: 'riley',
    name: 'Riley',
    title: 'Researcher workspace',
    topic: 'Model evaluation',
    action: 'Explore research projects',
    destination: '/labs/research',
  },
  {
    identity: 'casey',
    name: 'Casey',
    title: 'Engineer workspace',
    topic: 'Inference optimization',
    action: 'Explore engineering projects',
    destination: '/labs/research',
  },
  {
    identity: 'jordan',
    name: 'Jordan',
    title: 'Data contributor workspace',
    topic: 'Dataset creation',
    action: 'Find data contribution opportunities',
    destination: '/labs/datasets/opportunities',
  },
]) {
  for (const theme of ['Light', 'Dark']) {
    test(`${role.identity} dashboard in ${theme.toLowerCase()} theme`, async ({ page }) => {
      await page.setViewportSize({ width: theme === 'Dark' ? 390 : 1440, height: 900 });
      await enterLabs(page, role.identity);
      await page.getByRole('button', { name: theme + ' theme' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme.toLowerCase());
      await expect(
        page.getByRole('heading', { name: 'Welcome, ' + role.name + '.', exact: true }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: role.title, exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { name: role.topic, exact: true })).toBeVisible();
      await expect(page.getByText('No funded rewards connected')).toBeVisible();
      await expect(page.getByRole('region', { name: 'My work summary' })).toBeVisible();
      const metrics = page.getByRole('region', { name: 'My work summary' });
      if (role.identity === 'jordan') {
        await expect(metrics.getByRole('link', { name: /^Data contributions / })).toBeVisible();
        await expect(metrics.getByRole('link', { name: /^My experiments / })).toHaveCount(0);
      } else {
        await expect(metrics.getByRole('link', { name: /^My experiments / })).toBeVisible();
        await expect(metrics.getByRole('link', { name: /^Data contributions / })).toHaveCount(0);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        audit.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
      ).toEqual([]);
      await page.getByRole('link', { name: role.action, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(role.destination + '$'));
    });
  }
}

test('guest and applicant cannot see admitted contributor metrics', async ({ page }) => {
  await page.goto('/labs/contributors');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
  await enterLabs(page, 'taylor');
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Contributor dashboard', exact: true })
    .click();
  await expect(page.getByText('Contributor access pending')).toBeVisible();
  await expect(page.getByRole('region', { name: 'My work summary' })).toHaveCount(0);
});

test('dashboard shows scoped changes after a local data contribution', async ({ page }) => {
  await enterLabs(page, 'jordan');
  const metric = page.getByRole('link', { name: /^Data contributions / });
  const before = Number(await metric.locator('strong').textContent());
  await page.getByRole('link', { name: 'Find data contribution opportunities' }).click();
  await page.getByRole('link', { name: 'Mathematical reasoning', exact: false }).first().click();
  await page
    .getByRole('navigation', { name: 'Dataset sections' })
    .getByRole('link', { name: 'Knowledge Studio' })
    .click();
  const form = page
    .locator('.research-form-card')
    .filter({ has: page.getByRole('heading', { name: 'Create knowledge example', exact: true }) });
  await form.getByLabel('Question or instruction').fill('Fictional dashboard contribution');
  await form.getByLabel('Expected response').fill('Synthetic response');
  await form.getByLabel('Supporting explanation').fill('Fictional subject explanation.');
  await form.getByLabel('Fictional source / provenance').fill('Synthetic source only.');
  await form.getByLabel('Rights declaration (preview only)').selectOption('original');
  await form.getByRole('button', { name: 'Save draft example' }).click();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Contributor dashboard', exact: true })
    .click();
  await expect(metric.locator('strong')).toHaveText(String(before + 1));
  await enterLabs(page, 'riley');
  await expect(page.getByRole('heading', { name: 'Welcome, Riley.' })).toBeVisible();
  await expect(page.getByText('Fictional dashboard contribution')).toHaveCount(0);
});
