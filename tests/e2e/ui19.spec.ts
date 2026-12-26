import { expect, test, type Page, type Locator } from '@playwright/test';
import { cloudPage } from './support/surfaces';
import { enterPreviewCredentials } from './support/account';

async function css(locator: Locator, name: string, expected: string) {
  await expect(locator).toHaveCSS(name, expected);
}

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

const sizes = [
  { width: 1440, column: 32, panel: 28, section: 40, publicPadding: 32, grid: 20 },
  { width: 820, column: 24, panel: 24, section: 32, publicPadding: 28, grid: 16 },
  { width: 390, column: 20, panel: 16, section: 28, publicPadding: 24, grid: 16 },
];

for (const theme of ['Light', 'Dark']) {
  for (const size of sizes) {
    test(`UI-19 public rhythm in ${theme} at ${size.width}px`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: 900 });
      await page.goto('/?tab=models');
      await page.getByRole('button', { name: theme + ' theme' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme.toLowerCase());
      await css(page.locator('.community-intro + .community-tabs'), 'margin-top', '68px');
      await css(page.locator('.community-intro + .community-tabs'), 'margin-bottom', '44px');
      await css(page.locator('.community-layout'), 'column-gap', size.column + 'px');
      await css(page.locator('.community-panel-body').first(), 'padding-top', size.panel + 'px');
      await fits(page);
      await page.goto('/project');
      await css(
        page.locator('.community-hub-header + .community-disclaimer'),
        'margin-bottom',
        size.section + 'px',
      );
      await fits(page);
      await cloudPage(page);
      await page.getByRole('button', { name: theme + ' theme' }).click();
      await css(
        page.locator('.cloud-audience-grid article').first(),
        'padding-top',
        size.publicPadding + 'px',
      );
      await fits(page);
      await cloudPage(page, '/templates');
      await css(page.locator('.cloud-templates'), 'row-gap', size.section + 'px');
      await fits(page);
    });
  }

  test(`UI-19 Labs and focused onboarding preserve navigation in ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/sign-in');
    await page.getByRole('button', { name: theme + ' theme' }).click();
    await css(page.locator('.auth-form'), 'row-gap', '20px');
    await css(page.locator('.auth-form-panel'), 'row-gap', '32px');
    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
    await enterPreviewCredentials(page, 'casey');
    await expect(page).toHaveURL(/\/labs$/);
    await css(page.locator('.labs-dashboard'), 'row-gap', '40px');
    await css(page.locator('.labs-work-metrics'), 'column-gap', '20px');
    await fits(page);
    await page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Add experience' })
      .click();
    await expect(page.getByRole('heading', { name: 'How will you use Neumae?' })).toBeVisible();
    await css(page.locator('.path-group-options').first(), 'row-gap', '16px');
    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await css(page.locator('.path-group-options').first(), 'row-gap', '12px');
    await fits(page);
    await page.getByRole('radio', { name: /Researcher/ }).check();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.getByRole('heading', { name: /Set up your/ })).toBeVisible();
  });
}
