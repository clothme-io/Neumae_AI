import { enterPreviewCredentials } from './support/account';
import { test, expect, type Page } from '@playwright/test';
import { cloudPage } from './support/surfaces';
import AxeBuilder from '@axe-core/playwright';

async function signUp(page: Page, cloud: boolean) {
  if (cloud) await cloudPage(page);
  else await page.goto('/');
  await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Create account', exact: true }).first().click();
  await page.getByLabel('Full name').fill('Jamie Example');
  await page.getByLabel('Email address').fill('jamie@example.test');
  await page.getByLabel('Password').fill('demo-password');
  await page.getByRole('button', { name: 'Continue to verification' }).click();
  await expect(page.getByRole('heading', { name: 'Verify your email' })).toBeVisible();
  await page.getByLabel('Verification code').fill('123456');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'How will you use Neumae?' })).toBeVisible();
}

const journeys = [
  {
    path: 'personal',
    radio: /Personal/,
    route: 'personal',
    heading: 'How can I help you, Jamie?',
    nav: 'Chat',
  },
  {
    path: 'family',
    radio: /Family/,
    route: 'personal',
    heading: 'How can I help you, Jamie?',
    nav: 'Family profiles',
  },
  {
    path: 'researcher',
    radio: /Researcher/,
    route: 'labs',
    heading: 'Research',
    nav: 'Research projects',
  },
  {
    path: 'engineer',
    radio: /Engineer/,
    route: 'labs',
    heading: 'Engineering',
    nav: 'Research projects',
  },
  {
    path: 'data',
    radio: /Data contributor/,
    route: 'labs',
    heading: 'Data contribution',
    nav: 'Datasets',
  },
  {
    path: 'developer',
    radio: /Developer/,
    route: 'cloud',
    heading: 'Your projects',
    nav: 'Projects',
  },
  { path: 'team', radio: /Startup or team/, route: 'cloud', heading: 'Team projects', nav: 'Team' },
  {
    path: 'enterprise',
    radio: /Enterprise/,
    route: 'enterprise',
    heading: 'Living Models',
    nav: 'Governance',
  },
  {
    path: 'academic',
    radio: /Academic institution/,
    route: 'labs',
    heading: 'Academic research',
    nav: 'Research projects',
  },
] as const;
for (const journey of journeys) {
  test(`landing -> new account -> ${journey.path} experience`, async ({ page }) => {
    await signUp(page, journey.route !== 'labs');
    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toHaveCount(0);
    await page.getByRole('radio', { name: journey.radio }).check();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.getByRole('heading', { name: /Set up your/ })).toBeVisible();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await page.waitForURL('**/' + journey.route);
    await expect(page.getByRole('heading', { name: journey.heading, exact: true })).toBeVisible();
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(nav.getByRole('link', { name: journey.nav, exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Design system' })).toHaveCount(0);
    if (journey.route !== 'labs')
      await expect(nav.getByRole('link', { name: 'Datasets' })).toHaveCount(0);
    if (journey.route !== 'cloud')
      await expect(nav.getByRole('link', { name: 'Projects', exact: true })).toHaveCount(0);
    if (journey.route === 'personal') {
      await page.getByLabel('Message Neumae').fill('A fictional question');
      await page.getByRole('button', { name: 'Send message' }).click();
      await expect(page.getByText('A fictional question', { exact: true })).toBeVisible();
      await expect(page.getByText('Neumae · Scripted preview')).toBeVisible();
      if (journey.path === 'family') {
        await page.getByLabel('Family profile').selectOption('Household profile');
        await expect(page.getByText('A fictional question', { exact: true })).toHaveCount(0);
        await page.getByLabel('Family profile').selectOption('Personal');
        await expect(page.getByText('A fictional question', { exact: true })).toBeVisible();
      }
      await page.getByRole('button', { name: 'New chat' }).click();
      await expect(page.getByText('A fictional question', { exact: true })).toHaveCount(0);
    }
    if (['researcher', 'engineer', 'data'].includes(journey.path)) {
      await page.getByRole('link', { name: 'Start contributor application' }).click();
      await expect(
        page.getByRole('heading', { name: 'Choose your contribution areas' }),
      ).toBeVisible();
    }
  });
}

test('returning accounts bypass onboarding and can switch product context', async ({ page }) => {
  await cloudPage(page);
  await page.getByRole('link', { name: 'Log in', exact: true }).first().click();
  await enterPreviewCredentials(page);
  await expect(page.getByRole('heading', { name: 'How can I help you, Alex?' })).toBeVisible();
  await page.getByRole('button', { name: /Switch workspace/ }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Northstar Studio/ })
    .click();
  await expect(page.getByRole('heading', { name: 'Team projects' })).toBeVisible();
  await page.getByRole('button', { name: /Switch workspace/ }).click();
  await expect(
    page.getByRole('dialog').getByRole('button', { name: /Research Collective/ }),
  ).toHaveCount(0);
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Personal workspace/ })
    .click();
  await expect(page.getByRole('heading', { name: 'How can I help you, Alex?' })).toBeVisible();
  await page.getByRole('link', { name: 'Account settings' }).click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});

test('landing and personal account remain accessible in light, dark and mobile', async ({
  page,
}) => {
  await cloudPage(page);
  for (const theme of ['Light', 'Dark']) {
    await page.getByRole('button', { name: theme + ' theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme.toLowerCase());
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
    ).toEqual([]);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link', { name: 'Log in', exact: true }).first().click();
  await enterPreviewCredentials(page);
  await expect(page.getByRole('heading', { name: 'How can I help you, Alex?' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual(
    [],
  );
});
