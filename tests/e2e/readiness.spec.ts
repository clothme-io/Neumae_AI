import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { cloudPage } from './support/surfaces';
import { enterPreviewCredentials } from './support/account';

const nav = (page: Page) => page.getByRole('navigation', { name: 'Main navigation' });
async function logIn(page: Page, identity = 'alex', cloud = false) {
  if (cloud) await cloudPage(page, '/sign-in');
  else await page.goto('/sign-in');
  await enterPreviewCredentials(page, identity);
  await expect(page.getByRole('button', { name: /^Switch workspace/ })).toBeVisible();
}
async function switchTo(page: Page, name: string) {
  await page.getByRole('button', { name: /^Switch workspace/ }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: new RegExp(name) })
    .click();
}
async function checkPage(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual(
    [],
  );
}

test('signed-in registry filtering preserves the account, scope and history', async ({ page }) => {
  await logIn(page, 'casey');
  await nav(page).getByRole('link', { name: 'Model registry' }).click();
  await page.getByRole('textbox', { name: 'Search models' }).fill('Code');
  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Code reference' })).toBeVisible();
  await expect(nav(page).getByRole('link', { name: 'Account settings' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Switch workspace/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('textbox', { name: 'Search models' })).toHaveValue('');
  await expect(nav(page).getByRole('link', { name: 'Account settings' })).toBeVisible();
});

test('registry and release actions respect contributor admission status', async ({ page }) => {
  await logIn(page, 'casey');
  await nav(page).getByRole('link', { name: 'Model registry' }).click();
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Become a contributor' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Explore contribution' }),
  ).toHaveCount(0);
  await page.getByRole('link', { name: /Text reference/ }).click();
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Become a contributor' }),
  ).toHaveCount(0);
  await logIn(page, 'taylor');
  await nav(page).getByRole('link', { name: 'Model registry' }).click();
  await page.getByRole('main').getByRole('link', { name: 'Track application' }).click();
  await expect(page.getByRole('heading', { name: /application/i }).first()).toBeVisible();
});

test('signed-in landing footer returns to the account without offering a new login', async ({
  page,
}) => {
  await logIn(page, 'alex', true);
  await page.getByRole('link', { name: 'Neumae home' }).click();
  const footer = page.getByRole('contentinfo');
  await expect(footer.getByRole('link', { name: 'Continue to account' })).toBeVisible();
  await expect(footer.getByRole('link', { name: 'Log in' })).toHaveCount(0);
  await expect(footer.getByRole('link', { name: 'Create account' })).toHaveCount(0);
  await footer.getByRole('link', { name: 'Continue to account' }).click();
  await expect(page.getByRole('heading', { name: 'How can I help you, Alex?' })).toBeVisible();
});

test('workspace directory and details have a clear path to the correct product', async ({
  page,
}) => {
  await logIn(page, 'alex', true);
  await nav(page).getByRole('link', { name: 'All workspaces' }).click();
  await page.getByRole('button', { name: 'Open Northstar Studio' }).click();
  await expect(page.getByRole('heading', { name: 'Team projects' })).toBeVisible();
  await nav(page).getByRole('link', { name: 'Current workspace' }).click();
  await expect(page.getByRole('heading', { name: 'Northstar Studio' })).toBeVisible();
  await page.getByRole('link', { name: 'Open Neumae Cloud' }).click();
  await expect(page.getByRole('heading', { name: 'Team projects' })).toBeVisible();
});

test('mobile navigation is dismissible with Escape and returns keyboard focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/labs/models');
  const toggle = page.getByRole('button', { name: 'Open menu' });
  await toggle.click();
  const drawer = page.getByRole('dialog', { name: 'Workspace navigation' });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'Close menu' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(drawer).not.toBeVisible();
  await expect(toggle).toBeFocused();
});

for (const theme of ['Light', 'Dark'] as const) {
  test(`account, Cloud and Enterprise settings are usable in ${theme.toLowerCase()} at phone width`, async ({
    page,
  }) => {
    await logIn(page, 'casey', true);
    await page.getByRole('button', { name: theme + ' theme' }).click();
    await switchTo(page, 'Northstar Studio');
    await expect(page.getByRole('heading', { name: 'Team projects' })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await checkPage(page);
    await page.getByRole('link', { name: 'Workspace settings' }).click();
    await expect(page.getByLabel('Workspace name')).toBeDisabled();
    await checkPage(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await switchTo(page, 'Atlas Institute');
    await expect(page.getByRole('heading', { name: 'Living Models' })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await checkPage(page);
    await page.getByRole('link', { name: 'Workspace settings' }).click();
    await expect(page.getByLabel('Workspace name')).toBeEnabled();
    await checkPage(page);
    await page.getByRole('button', { name: 'Open menu' }).click();
    await nav(page).getByRole('link', { name: 'Account settings' }).click();
    await expect(page.getByRole('heading', { name: 'Account settings' })).toBeVisible();
    await checkPage(page);
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  });
}

test('signed-out product routes do not expose workspace records', async ({ page }) => {
  for (const path of ['/cloud', '/enterprise', '/personal', '/workspaces', '/account/profile']) {
    await cloudPage(page, path);
    await expect(
      page.getByRole('main').getByRole('button', { name: 'Log in', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
    await expect(page.getByText('Northstar Studio')).toHaveCount(0);
    await expect(page.getByText('Atlas Institute')).toHaveCount(0);
  }
});
