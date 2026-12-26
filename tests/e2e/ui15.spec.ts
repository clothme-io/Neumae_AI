import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { cloudPage, cloudUrl } from './support/surfaces';
import { enterPreviewCredentials } from './support/account';

for (const theme of ['Light', 'Dark']) {
  test(`community homepage and model project hub are public and accessible in ${theme}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: theme === 'Dark' ? 390 : 1440, height: 900 });
    await page.goto('/');
    await page.getByRole('button', { name: theme + ' theme' }).click();
    const headline = page.getByRole('heading', {
      name: 'Open-source, open-weight, open-development frontier AI.',
      exact: true,
      level: 1,
    });
    await expect(headline).toBeVisible();
    const opening = headline.locator('.community-headline-opening');
    await expect(opening).toHaveText('Open-source, open-weight,');
    if (theme === 'Light') {
      expect(
        await opening.evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return range.getClientRects().length;
        }),
      ).toBe(1);
    }
    expect(
      await page.locator('.community-intro + .community-tabs').evaluate((element) => {
        return (
          element.getBoundingClientRect().top -
          element.previousElementSibling!.getBoundingClientRect().bottom
        );
      }),
    ).toBeCloseTo(68, 1);
    expect(
      await page.locator('.community-intro + .community-tabs').evaluate((element) => {
        return (
          element.nextElementSibling!.getBoundingClientRect().top -
          element.getBoundingClientRect().bottom
        );
      }),
    ).toBeCloseTo(44, 1);
    await expect(
      page.locator('.community-intro').getByRole('heading', {
        name: 'Developed with contribution from all of us.',
        exact: true,
        level: 2,
      }),
    ).toBeVisible();
    expect(
      await headline.evaluate((element) => {
        const { fontSize, lineHeight } = getComputedStyle(element);
        return Number.parseFloat(lineHeight) - 1.08 * Number.parseFloat(fontSize);
      }),
    ).toBeCloseTo((5 * 4) / 3, 2);
    await expect(
      page.getByText('The Community Developed Intelligence Project', { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'What is Neumae?' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Shared contributions. Shared success.' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'A sustainable open-source ecosystem.' }),
    ).toBeVisible();
    await expect(
      page.getByText('5% of annual Eligible Distributable Surplus', { exact: false }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Explore the contributor programme' }),
    ).toHaveAttribute('href', '/contribute');
    await expect(
      page.getByRole('heading', { name: 'Intelligence evolves through proposals.' }),
    ).toBeVisible();
    await expect(
      page.getByText(
        'New ideas are refined through discussion, specification, testing and implementation before becoming part of the standard. Inspired by ECMAScript - the standard behind JavaScript.',
        { exact: true },
      ),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Neumae Improvement Proposals (NIPs)' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Explore the ECMAScript proposal process' }),
    ).toHaveAttribute('href', 'https://tc39.es/process-document/');
    await expect(page.getByRole('link', { name: 'Explore improvement proposals' })).toHaveCount(0);
    await expect(page.getByText(/\b(Aurora|Oba)\b/)).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Neumae Personal', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Neumae Enterprise', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Neumae Labs', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Neumae Cloud', exact: true })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Project community' })).toHaveCount(0);
    await expect(
      page.locator('.community-intro').getByText('Founding phase', { exact: true }),
    ).toHaveCount(0);
    await expect(
      page.locator('.community-intro').getByText('Public development', { exact: true }),
    ).toHaveCount(0);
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
    const homeNav = page.getByRole('navigation', { name: 'Community project navigation' });
    await expect(homeNav.getByRole('link', { name: 'Roadmap', exact: true })).toHaveCount(0);
    await expect(homeNav.getByRole('link', { name: 'Improvements', exact: true })).toHaveCount(0);
    await page
      .getByRole('navigation', { name: 'Community project navigation' })
      .getByRole('link', { name: 'Models', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Our first frontier language model', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'The model is under development.' }),
    ).toBeVisible();
    await expect(page.getByText(/\b(Aurora|Oba)\b/)).toHaveCount(0);
    const sidebar = page.getByRole('complementary', { name: 'Project community' });
    await expect(sidebar.getByRole('heading', { name: 'Project status' })).toBeVisible();
    await expect(sidebar.getByText('Under development', { exact: true })).toBeVisible();
    await expect(sidebar.getByRole('heading', { name: 'Latest release' })).toBeVisible();
    await expect(sidebar.getByRole('heading', { name: 'Governance & trust' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'View project' })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    expect(
      (await audit()).violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
    ).toEqual([]);
    await page
      .getByRole('navigation', { name: 'Public navigation' })
      .getByRole('link', { name: 'Project', exact: true })
      .click();
    await expect(page).toHaveURL('/project');
    await expect(
      page.getByRole('heading', { name: 'Our first frontier language model', exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/\b(Aurora|Oba)\b/)).toHaveCount(0);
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
  await page
    .getByRole('navigation', { name: 'Community project navigation' })
    .getByRole('link', { name: 'Models' })
    .click();
  await expect(
    page.getByRole('link', { name: 'Open contributor workspace', exact: true }).first(),
  ).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Public navigation' })
    .getByRole('link', { name: 'Project', exact: true })
    .click();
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

test('guest product entry routes to the separate commercial site and sign-in resumes Cloud', async ({
  page,
}) => {
  for (const path of ['/cloud', '/enterprise', '/personal', '/developer', '/workspaces']) {
    await cloudPage(page, path);
    const target = path;
    await expect(page).toHaveURL(cloudUrl + '/sign-in?next=' + encodeURIComponent(target));
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  }
  await page.goto('/');
  await page.getByRole('link', { name: 'Neumae Cloud', exact: true }).click();
  await expect(page).toHaveURL(cloudUrl + '/');
  await expect(
    page.getByRole('heading', { name: 'Intelligence that belongs to you.' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Explore Cloud', exact: true }).click();
  await expect(page).toHaveURL(cloudUrl + '/sign-in?next=%2Fcloud');
  await enterPreviewCredentials(page, 'casey');
  await expect(page).toHaveURL(cloudUrl + '/cloud');
  await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toBeVisible();
});

for (const theme of ['Light', 'Dark']) {
  test(`homepage tabs keep the hero and change both content columns in ${theme}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: theme === 'Dark' ? 390 : 1440, height: 900 });
    await page.goto('/');
    await page.getByRole('button', { name: theme + ' theme' }).click();
    const nav = page.getByRole('navigation', { name: 'Community project navigation' });
    const hero = page.locator('.community-intro');
    const heroText = await hero.innerText();
    const main = page.locator('.community-layout > div.community-column');
    const side = page.getByRole('complementary', { name: 'Project community' });
    for (const [tab, key, heading, sidebar] of [
      ['Models', 'models', 'Models', 'Project status'],
      ['Contributors', 'contributors', 'Contributor directory', 'Contributors'],
      ['Working groups', 'working-groups', 'Proposed working groups', 'Contributors'],
      ['Discussions', 'discussions', 'Discussions', 'Project activity'],
    ]) {
      if (theme === 'Light')
        await nav.evaluate((element) => element.scrollIntoView({ block: 'start' }));
      const before = await page.evaluate(() => scrollY);
      await nav.getByRole('link', { name: tab, exact: true }).click();
      await expect(page).toHaveURL('/?tab=' + key);
      await expect(hero).toHaveText(heroText, { useInnerText: true });
      await expect(main.getByRole('heading', { name: heading, exact: true })).toBeVisible();
      await expect(side.getByRole('heading', { level: 2 }).first()).toHaveText(sidebar);
      await expect(nav.getByRole('link', { name: tab, exact: true })).toHaveAttribute(
        'aria-current',
        'page',
      );
      await expect(nav.getByRole('link', { name: 'Overview', exact: true })).not.toHaveAttribute(
        'aria-current',
        'page',
      );
      if (theme === 'Light')
        expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(8);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    }
    await page.goBack();
    await expect(page).toHaveURL('/?tab=working-groups');
    await expect(main.getByRole('heading', { name: 'Proposed working groups' })).toBeVisible();
    await page.reload();
    await expect(main.getByRole('heading', { name: 'Proposed working groups' })).toBeVisible();
    await nav.getByRole('link', { name: 'Overview', exact: true }).click();
    await expect(page).toHaveURL('/');
    await expect(main.getByRole('heading', { name: 'What is Neumae?', exact: true })).toBeVisible();
    await expect(
      main.getByRole('heading', {
        name: 'Developed by the community, not just for the community.',
      }),
    ).toBeVisible();
    await expect(
      main.getByRole('heading', { name: 'Intelligence everyone can build on.' }),
    ).toBeVisible();
    await expect(
      main.getByRole('heading', { name: 'Help shape the future of intelligence.' }),
    ).toBeVisible();
    await expect(main.getByText(/\b(Aurora|Oba)\b/)).toHaveCount(0);
    await expect(side).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test('disabled public sections have no public entry points and old URLs redirect', async ({
  page,
}) => {
  for (const tab of ['roadmap', 'improvements']) {
    await page.goto('/?tab=' + tab);
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'What is Neumae?' })).toBeVisible();
    await page.goto('/project/' + tab);
    await expect(page).toHaveURL('/project');
    await expect(
      page.getByRole('heading', { name: 'Our first frontier language model', exact: true }),
    ).toBeVisible();
    const nav = page.getByRole('navigation', { name: 'Model project navigation' });
    await expect(nav.getByRole('link', { name: 'Roadmap', exact: true })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Improvements', exact: true })).toHaveCount(0);
    await expect(
      page.locator('a[href="/project/roadmap"], a[href="/project/improvements"]'),
    ).toHaveCount(0);
  }
});
