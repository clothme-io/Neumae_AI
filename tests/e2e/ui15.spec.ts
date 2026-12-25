import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { enterPreviewCredentials } from './support/account';

for (const theme of ['Light', 'Dark']) {
  test(`community homepage and model project hub are public and accessible in ${theme}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: theme === 'Dark' ? 390 : 1440, height: 900 });
    await page.goto('/');
    await page.getByRole('button', { name: theme + ' theme' }).click();
    await expect(
      page.getByRole('heading', { name: 'Free, open-source frontier AI. Developed by all of us.' }),
    ).toBeVisible();
    await expect(
      page.getByText('The Community Developed Intelligence Project', { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Aurora' })).toBeVisible();
    await expect(page.getByText('Our goal is to build frontier AI', { exact: false })).toHaveCount(
      0,
    );
    await expect(
      page.getByText('Development preview · Model access and licensing are pending.', {
        exact: false,
      }),
    ).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme.toLowerCase());
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const audit = async () =>
      new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
    expect(
      (await audit()).violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
    ).toEqual([]);
    await page.getByRole('link', { name: 'View project' }).click();
    await expect(page).toHaveURL('/project');
    await expect(page.getByRole('heading', { name: 'Aurora', exact: true })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
    await expect(page.getByText('No release yet', { exact: true })).toBeVisible();
    await expect(page.getByText('Licensing pending', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    expect(
      (await audit()).violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
    ).toEqual([]);
    await page
      .getByRole('navigation', { name: 'Model project navigation' })
      .getByRole('link', { name: 'Contributors' })
      .click();
    await expect(
      page.getByRole('heading', { name: 'No public contributor profiles yet' }),
    ).toBeVisible();
    await expect(page.getByText('Casey Chen')).toHaveCount(0);
    await expect(
      page.getByRole('link', { name: 'Apply to contribute', exact: true }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Apply to contribute', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Intelligence built by the world, for the world.' }),
    ).toBeVisible();
  });
}

test('public project tabs lead to shareable pages with transparent empty states', async ({
  page,
}) => {
  await page.goto('/project');
  const nav = page.getByRole('navigation', { name: 'Model project navigation' });
  for (const [tab, heading] of [
    ['Roadmap', 'Development roadmap'],
    ['Improvements', 'No public proposals recorded yet.'],
    ['Research', 'No public research findings recorded yet.'],
    ['Datasets', 'No public datasets released yet.'],
    ['Releases', 'No model released yet.'],
    ['Discussions', 'No public discussions yet.'],
  ]) {
    await nav.getByRole('link', { name: tab, exact: true }).click();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: tab, exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
  }
  await page.getByRole('link', { name: 'Explore working groups', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Proposed working groups' })).toBeVisible();
  await page.getByRole('link', { name: 'Explore application', exact: true }).nth(2).click();
  await expect(page).toHaveURL(/\/contribute\/apply\?track=data-contributor/);
  expect((await page.goto('/project/not-a-section'))?.status()).toBe(404);
});

test('signed-in contributor public entry retains role and never exposes profile in directory', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Log in', exact: true }).first().click();
  await enterPreviewCredentials(page, 'casey');
  await page.getByRole('link', { name: 'Neumae home' }).click();
  await expect(
    page.getByRole('link', { name: 'Open contributor workspace', exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Become a contributor', exact: true })).toHaveCount(
    0,
  );
  await page.getByRole('link', { name: 'View project' }).click();
  await page
    .getByRole('navigation', { name: 'Model project navigation' })
    .getByRole('link', { name: 'Contributors' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'No public contributor profiles yet' }),
  ).toBeVisible();
  await expect(page.getByText('Casey Chen')).toHaveCount(0);
  await page.getByRole('link', { name: 'Open contributor workspace', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: /Welcome, Casey/ })).toBeVisible();
});

test('guest product entry redirects directly to focused login and resumes Cloud after sign-in', async ({
  page,
}) => {
  for (const path of ['/cloud', '/enterprise', '/personal', '/developer', '/labs', '/workspaces']) {
    await page.goto(path);
    await expect(page).toHaveURL('/sign-in?next=' + encodeURIComponent(path));
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
  }
  await page.goto('/');
  await page.getByRole('link', { name: 'Neumae Cloud', exact: true }).click();
  await expect(page).toHaveURL('/sign-in?next=%2Fcloud');
  await enterPreviewCredentials(page, 'casey');
  await expect(page).toHaveURL('/cloud');
  await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toBeVisible();
});
