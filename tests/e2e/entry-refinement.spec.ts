import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { onboardingPaths } from '../../packages/contracts/src/workspace-preview';

async function verifyAccessible(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual(
    [],
  );
}

async function verifyNoHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

for (const theme of ['Light', 'Dark']) {
  test(`refined landing and onboarding at phone width in ${theme.toLowerCase()} theme`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByRole('button', { name: theme + ' theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme.toLowerCase());
    const publicNav = page.getByRole('navigation', { name: 'Public navigation' });
    await expect(publicNav.getByRole('link', { name: 'Products' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Log in', exact: true }).first()).toBeVisible();
    await verifyNoHorizontalOverflow(page);
    await verifyAccessible(page);
    await publicNav.getByRole('link', { name: 'Products' }).click();
    await expect(page.getByRole('link', { name: 'Neumae Personal', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Neumae Enterprise', exact: true })).toHaveCount(0);
    await publicNav.getByRole('link', { name: 'Community' }).click();
    await expect(page.getByRole('link', { name: 'Become a contributor' })).toBeVisible();
    await page.getByRole('link', { name: 'Create account', exact: true }).first().click();
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await verifyNoHorizontalOverflow(page);
    await verifyAccessible(page);
    await page.getByLabel('Full name').fill('Entry Example');
    await page.getByLabel('Email address').fill('entry@example.test');
    await page.getByLabel('Password').fill('demo-password');
    await page.getByRole('button', { name: 'Continue to verification' }).click();
    await expect(page.getByRole('heading', { name: 'Verify your email' })).toBeVisible();
    await verifyNoHorizontalOverflow(page);
    await page.getByLabel('Verification code').fill('123456');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'How will you use Neumae?' })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
    for (const group of [
      'Individuals and families',
      'Research and contributions',
      'Developers and teams',
      'Institutions',
    ]) {
      await expect(page.getByRole('heading', { name: group, exact: true })).toBeVisible();
    }
    await expect(page.getByRole('radio')).toHaveCount(onboardingPaths.length);
    const values = await page
      .getByRole('radio')
      .evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value));
    expect([...values].sort()).toEqual([...onboardingPaths].sort());
    await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeDisabled();
    await verifyNoHorizontalOverflow(page);
    await verifyAccessible(page);
    const dataPath = page.getByRole('radio', { name: /Data contributor/ });
    await dataPath.focus();
    await dataPath.press('Space');
    await expect(dataPath).toBeChecked();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.getByRole('heading', { name: /Set up your data contributor/ })).toBeVisible();
    await verifyNoHorizontalOverflow(page);
    await verifyAccessible(page);
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Review your setup' })).toBeVisible();
    await verifyNoHorizontalOverflow(page);
    await verifyAccessible(page);
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('heading', { name: /Set up your data contributor/ })).toBeVisible();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(
      page.getByRole('heading', { name: 'Data contribution', exact: true }),
    ).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme.toLowerCase());
  });
}

test('narrow phone entry retains usable account controls', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  await verifyNoHorizontalOverflow(page);
  await expect(page.getByRole('link', { name: 'Log in', exact: true }).first()).toBeVisible();
  await page.getByRole('link', { name: 'Log in', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await verifyNoHorizontalOverflow(page);
  await verifyAccessible(page);
});
