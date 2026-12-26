import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { cloudPage, cloudUrl, foundationUrl } from './support/surfaces';
import { enterPreviewCredentials } from './support/account';
import { surfacePaths } from '../../packages/account/src/surface';

for (const theme of ['Light', 'Dark']) {
  test(`Cloud lifecycle and audience landing works in ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: theme === 'Light' ? 1440 : 390, height: 900 });
    await cloudPage(page);
    await page.getByRole('button', { name: theme + ' theme' }).click();
    await expect(
      page.getByRole('heading', { name: 'Intelligence that belongs to you.' }),
    ).toBeVisible();
    for (const name of ['Auto-train', 'Serve', 'Improve'])
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(page.locator('.cloud-lead')).toContainText('everyday life and business');
    await expect(page.locator('.cloud-hero-audience')).toHaveText(
      'For individuals, small businesses, startups, enterprises, governments and institutions.',
    );
    await expect(
      page.getByRole('heading', { name: 'Start simply. Take control when you need it.' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Your data. Your intelligence. Your control.' }),
    ).toBeVisible();
    await expect(
      page.getByText('Auto-training, model serving and compute are not connected yet.', {
        exact: false,
      }),
    ).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Cloud navigation' })
      .getByRole('link', { name: 'Auto-train' })
      .click();
    await expect(page).toHaveURL(cloudUrl + '/#train');
    await expect(page.locator('#train')).toContainText('Stay in control of learning');
    for (const name of [
      'Personal',
      'Small businesses',
      'Startups',
      'Enterprises',
      'Governments',
      'Institutions',
    ])
      await expect(
        page.locator('.cloud-audience-label').getByText(name, { exact: true }),
      ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
      ).violations.map((v) => v.id),
    ).toEqual([]);
    await page.getByRole('link', { name: 'Explore templates', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Deployment templates' })).toBeVisible();
    await expect(page.getByRole('button', { name: /deploy/i })).toHaveCount(0);
  });
}
test('both applications have independent account sessions and onboarding choices', async ({
  page,
}) => {
  await page.goto('/sign-in');
  await enterPreviewCredentials(page, 'casey');
  await expect(page).toHaveURL(foundationUrl + '/labs');
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Add experience' })
    .click();
  await expect(page.getByRole('radio')).toHaveCount(surfacePaths.foundation.length);
  expect(
    await page
      .getByRole('radio')
      .evaluateAll((inputs) => inputs.map((i) => (i as HTMLInputElement).value).sort()),
  ).toEqual([...surfacePaths.foundation].sort());
  await cloudPage(page);
  await expect(page.getByRole('link', { name: 'Log in', exact: true }).first()).toBeVisible();
  await cloudPage(page, '/sign-in');
  await enterPreviewCredentials(page, 'alex');
  await expect(page).toHaveURL(cloudUrl + '/personal');
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Add experience' })
    .click();
  await expect(page.getByRole('radio')).toHaveCount(surfacePaths.cloud.length);
  expect(
    await page
      .getByRole('radio')
      .evaluateAll((inputs) => inputs.map((i) => (i as HTMLInputElement).value).sort()),
  ).toEqual([...surfacePaths.cloud].sort());
  await cloudPage(page, '/labs');
  await expect(page).toHaveURL(foundationUrl + '/sign-in?next=%2Flabs');
});

test('public heroes use shared typography and balanced desktop height in both themes', async ({
  page,
  context,
}) => {
  const cloud = await context.newPage();
  for (const width of [1440, 390]) {
    await Promise.all([
      page.setViewportSize({ width, height: 900 }),
      cloud.setViewportSize({ width, height: 900 }),
    ]);
    await Promise.all([page.goto('/'), cloudPage(cloud)]);
    for (const theme of ['Light', 'Dark']) {
      for (const surface of [page, cloud]) {
        await surface.getByRole('button', { name: theme + ' theme' }).click();
        await surface.evaluate(() => document.fonts.ready);
        await expect(surface.locator('html')).toHaveAttribute('data-theme', theme.toLowerCase());
        const heading = await surface.getByRole('heading', { level: 1 }).evaluate((el) => {
          const { fontSize, lineHeight } = getComputedStyle(el);
          return Number.parseFloat(lineHeight) / Number.parseFloat(fontSize);
        });
        expect(heading).toBeCloseTo(1.1, 2);
        expect(
          await surface.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        ).toBe(true);
      }
      if (width === 1440) {
        const intro = await page.locator('.community-intro').boundingBox();
        const tabs = await page.locator('.community-tabs').boundingBox();
        const hero = await cloud.locator('.cloud-hero').boundingBox();
        expect(intro).not.toBeNull();
        expect(tabs).not.toBeNull();
        expect(hero).not.toBeNull();
        const foundationHeight = tabs!.y + tabs!.height - intro!.y;
        expect(Math.abs(foundationHeight - hero!.height)).toBeLessThan(80);
      }
      await expect(page.locator('.community-intro-actions')).toBeVisible();
      await expect(
        page.getByRole('navigation', { name: 'Community project navigation' }),
      ).toBeVisible();
    }
  }
  await cloud.close();
});
