// Disposable integration stack only. A real browser exercises the actual Next.js
// account proxy, preserving the identity provider's redirects and cookie handling.
import { chromium } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const foundation = 'http://127.0.0.1:3000';
const cloud = 'http://127.0.0.1:3001';
const issuer = 'http://127.0.0.1:18090/realms/neumae';
const password = process.env.IDENTITY_TEST_PASSWORD;
let stage = 'waiting for disposable services';
let browser;

function check(condition, reason) {
  if (!condition) throw new Error(reason);
}

async function waitFor(url, status) {
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
      if (response.status === status) return;
    } catch {
      // Startup includes Keycloak's first realm import.
    }
    await delay(2000);
  }
  throw new Error('Disposable service did not become ready');
}

try {
  check(password, 'Disposable seeded account not configured');
  await Promise.all([
    waitFor(issuer + '/.well-known/openid-configuration', 200),
    waitFor(foundation + '/api/account/me', 401),
    waitFor(cloud + '/api/account/me', 401),
  ]);
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  // Diagnostics deliberately exclude query strings, credentials, cookies and response bodies.
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (
      (url.origin === foundation || url.origin === cloud) &&
      url.pathname.startsWith('/api/account/')
    ) {
      console.log('Account response', url.origin, url.pathname, response.status());
    } else if (url.origin === new URL(issuer).origin && response.status() >= 400) {
      console.log('Identity provider response', response.status());
    }
  });

  async function call(origin, path, method = 'GET', data, expected = 200, originHeader = origin) {
    const response = await context.request.fetch(origin + '/api/account/' + path, {
      method,
      headers: { Origin: originHeader },
      data,
      maxRedirects: 0,
    });
    check(response.status() === expected, 'Account request returned an unexpected status');
    return expected === 200 ? response.json() : undefined;
  }

  async function login(origin) {
    await page.goto(origin + '/sign-in');
    await page.locator('a[href="/api/account/auth/login"]').click();
    const loginForm = page.locator('#kc-form-login');
    const directory = page.getByRole('heading', { name: 'Your workspaces', exact: true });
    // Keycloak may reuse its SSO session when entering the other application.
    await loginForm.or(directory).first().waitFor({ state: 'visible', timeout: 45000 });
    if (await loginForm.isVisible()) {
      check(page.url().startsWith(issuer + '/'), 'Unexpected credential destination');
      await loginForm.locator('#username').fill('local-test');
      await loginForm.locator('#password').fill(password);
      await loginForm.locator('#kc-login').click();
    }
    await directory.waitFor({ state: 'visible', timeout: 45000 });
    check(new URL(page.url()).origin === origin, 'Unexpected application origin');
    return call(origin, 'me');
  }

  stage = 'Foundation login';
  const a = await login(foundation);
  check(a.identity.email === 'local-test@example.test', 'Unexpected test identity');
  check(
    a.tenants.length === 1 &&
      a.tenants[0].kind === 'community' &&
      a.tenants[0].role === 'owner' &&
      a.workspaces.length === 0 &&
      a.completed_paths.length === 0,
    'Verified Foundation login must provision only a private individual tenant',
  );
  stage = 'cross-surface and cross-origin rejection';
  await call(cloud, 'me', 'GET', undefined, 401);
  await call(
    foundation,
    'onboarding/complete',
    'POST',
    { path: 'researcher', workspace_name: 'Local research' },
    403,
    cloud,
  );

  stage = 'Foundation browser onboarding';
  await page.goto(foundation + '/onboarding');
  await page.getByRole('radio', { name: /Researcher/ }).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Workspace name').fill('Local research');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Create workspace' }).click();
  await page.getByRole('heading', { name: 'Local research', exact: true }).waitFor();
  const account = await call(foundation, 'me');
  check(
    account.workspaces.some(
      (w) => w.name === 'Local research' && w.product === 'labs' && w.tenant_id === a.tenants[0].id,
    ),
    'Research workspace was not persisted',
  );

  stage = 'Foundation data contributor application';
  await page.goto(foundation + '/contribute/apply');
  await page.getByRole('heading', { name: 'Apply to contribute' }).waitFor();
  await page.getByRole('checkbox', { name: 'Data & knowledge contributor' }).check();
  await page.getByLabel('Primary discipline').selectOption('data-contributor');
  await page.getByLabel('Areas of expertise').fill('Test language expertise');
  await page.getByLabel('Experience and background').fill('Test teaching experience');
  await page.getByLabel('What would you like to contribute?').fill('Corpus validation');
  await page.getByRole('textbox', { name: 'Availability', exact: true }).fill('Occasional');
  await page.getByLabel('Preferred collaboration').fill('Independent');
  await page.getByRole('checkbox', { name: /I understand that admission/ }).check();
  await page.getByRole('button', { name: 'Submit application' }).click();
  await page.getByRole('heading', { name: 'Your application' }).waitFor();
  const programme = await call(foundation, 'contributors/me');
  check(
    programme.applications.length === 1 &&
      programme.applications[0].application.status === 'submitted' &&
      programme.profiles.length === 0,
    'Application does not grant admission',
  );
  await call(foundation, 'contributors/review', 'GET', undefined, 403);
  await call(
    foundation,
    'contributors/application/' + programme.applications[0].application.id + '/actions',
    'POST',
    { action: 'withdraw' },
    403,
    cloud,
  );
  await call(cloud, 'contributors/directory', 'GET', undefined, 404);

  stage = 'Foundation model registry authorization';
  const models = await call(foundation, 'models/manage');
  check(
    models.roles.length === 0 && models.projects.length === 0,
    'Ordinary accounts cannot manage models',
  );
  await call(
    foundation,
    'models/projects',
    'POST',
    {
      id: randomUUID(),
      name: 'Unauthorized test project',
      summary: 'Must never be persisted',
    },
    403,
  );
  const anonymous = await fetch(foundation + '/api/account/models/registry');
  check(
    anonymous.status === 200 && (await anonymous.json()).length === 0,
    'Anonymous registry must show no synthetic releases',
  );
  const registry = await call(foundation, 'models/registry');
  check(registry.length === 0, 'No synthetic public release');
  await call(cloud, 'models/registry', 'GET', undefined, 404);
  await page.goto(foundation + '/?tab=models');
  await page
    .getByText('Our first frontier language model is under development.', { exact: true })
    .waitFor();

  stage = 'Cloud login and surface isolation';
  const b = await login(cloud);
  check(b.identity.id !== a.identity.id && b.workspaces.length === 0, 'Surface isolation failed');
  check(
    b.tenants.length === 1 &&
      b.tenants[0].kind === 'personal' &&
      b.tenants[0].role === 'owner' &&
      b.tenants[0].id !== a.tenants[0].id,
    'Verified Cloud login must provision an independent private personal tenant',
  );
  stage = 'Cloud personal and organization onboarding';
  const personal = await call(cloud, 'onboarding/complete', 'POST', {
    path: 'personal',
    workspace_name: 'Local personal',
  });
  const organization = await call(cloud, 'onboarding/complete', 'POST', {
    path: 'team',
    workspace_name: 'Local organization',
  });
  const cloudAccount = await call(cloud, 'me');
  check(
    personal.tenant_id === b.tenants[0].id &&
      organization.tenant_id !== personal.tenant_id &&
      cloudAccount.tenants.some(
        (t) => t.id === organization.tenant_id && t.kind === 'organization',
      ) &&
      cloudAccount.workspaces.length === 2,
    'Personal and organization workspaces must have independent tenant ownership',
  );
  check(
    (await call(foundation, 'me')).workspaces.length === 1,
    'Cloud onboarding must not alter Foundation workspaces',
  );

  stage = 'BE-03 browser organization creation and verified workspace selection';
  await page.goto(cloud + '/workspaces');
  await page.getByText('Create an organization', { exact: true }).click();
  await page.getByLabel('Organization name').fill('Browser-created organization');
  await page.getByLabel('First workspace name').fill('Browser-created workspace');
  await page.getByRole('button', { name: 'Create organization', exact: true }).click();
  await page
    .getByRole('heading', { name: 'Browser-created workspace', exact: true })
    .waitFor({ timeout: 30000 });
  const afterCreation = await call(cloud, 'me');
  const createdTenant = afterCreation.tenants.find(
    (t) => t.name === 'Browser-created organization',
  );
  const createdWorkspace = afterCreation.workspaces.find(
    (w) => w.name === 'Browser-created workspace',
  );
  check(
    createdTenant && createdWorkspace && createdTenant.id === createdWorkspace.tenant_id,
    'Browser organization ownership was not persisted',
  );
  const scopedPath = 'tenants/' + createdTenant.id + '/workspaces/' + createdWorkspace.id;
  check((await call(cloud, scopedPath)).id === createdWorkspace.id, 'Scoped workspace read failed');
  await call(
    cloud,
    'tenants/' + b.tenants[0].id + '/workspaces/' + createdWorkspace.id,
    'GET',
    undefined,
    404,
  );
  await call(foundation, scopedPath, 'GET', undefined, 404);
  stage = 'Connected Cloud project planning via real browser and Rust API';
  check(createdWorkspace.product === 'cloud', 'Expected a verified Cloud workspace');
  await page.getByRole('heading', { name: 'Projects', exact: true }).waitFor();
  stage = 'Connected Cloud: enter project details';
  await page.locator('#connected-project-name').fill('Browser plan fixture');
  await page.locator('#connected-project-budget').fill('123.45');
  stage = 'Connected Cloud: submit project';
  await page.getByRole('button', { name: 'Create project', exact: true }).click();
  await page.getByRole('heading', { name: 'Environments', exact: true }).waitFor();
  const projectRows = await call(cloud, scopedPath + '/cloud/projects');
  const planned = projectRows.find((p) => p.name === 'Browser plan fixture');
  check(
    planned && planned.budget_usd_minor === '12345',
    'Project did not persist with exact budget',
  );
  stage = 'Connected Cloud: add environment';
  await page.getByRole('textbox', { name: 'New environment', exact: true }).fill('Integration');
  await page.getByRole('button', { name: 'Add environment', exact: true }).click();
  await page.getByText('Integration · custom', { exact: true }).waitFor();
  const planPath = scopedPath + '/cloud/projects/' + planned.id;
  let plan = await call(cloud, planPath);
  const integrationEnvironment = plan.environments.find((e) => e.name === 'Integration');
  check(integrationEnvironment, 'Environment did not persist');
  stage = 'Connected Cloud: save service plan';
  await page.getByRole('textbox', { name: 'Service name', exact: true }).fill('Fixture service');
  await page.getByLabel('Environment', { exact: true }).selectOption(integrationEnvironment.id);
  await page.getByRole('button', { name: 'Save service plan', exact: true }).click();
  await page.getByText('Fixture service · app · Integration · planned', { exact: true }).waitFor();
  plan = await call(cloud, planPath);
  check(
    plan.services.some(
      (service) =>
        service.name === 'Fixture service' &&
        service.environment_id === integrationEnvironment.id &&
        service.state === 'planned',
    ),
    'Service plan did not persist',
  );
  stage = 'Connected Cloud: persistence and surface isolation';
  await page.reload();
  await page.getByRole('heading', { name: 'Browser plan fixture', exact: true }).waitFor();
  await call(foundation, planPath, 'GET', undefined, 404);
  await call(
    cloud,
    'tenants/' + b.tenants[0].id + '/workspaces/' + createdWorkspace.id + '/cloud/projects',
    'GET',
    undefined,
    404,
  );
  stage = 'BE-03 private workspace creation and rename';
  const input = { id: randomUUID(), name: 'Additional personal workspace', product: 'personal' };
  const privateCollection = 'tenants/' + b.tenants[0].id + '/workspaces';
  await call(cloud, privateCollection, 'POST', input, 403, foundation);
  const newPrivate = await call(cloud, privateCollection, 'POST', input);
  const repeatedPrivate = await call(cloud, privateCollection, 'POST', input);
  check(newPrivate.id === repeatedPrivate.id, 'Duplicate workspace created on retry');
  await call(
    cloud,
    privateCollection + '/' + newPrivate.id,
    'PATCH',
    { name: 'Renamed private workspace' },
    204,
  );
  check(
    (await call(cloud, privateCollection + '/' + newPrivate.id)).name ===
      'Renamed private workspace',
    'Workspace rename did not persist',
  );
  // The default test authentication has no verified strong ACR. Shared administration fails closed.
  await call(cloud, 'tenants/' + createdTenant.id, 'PATCH', { name: 'Unauthorized rename' }, 403);
  stage = 'Cloud session revocation';
  await call(cloud, 'auth/logout', 'POST', undefined, 204);
  await call(cloud, 'me', 'GET', undefined, 401);
  check(
    (await call(foundation, 'me')).identity.id === a.identity.id,
    'Cloud logout revoked the independent Foundation session',
  );
  stage = 'Foundation session revocation';
  await call(foundation, 'auth/logout', 'POST', undefined, 204);
  await call(foundation, 'me', 'GET', undefined, 401);
  console.log(
    'Browser login, origin enforcement, onboarding, isolation and session revocation passed.',
  );
} catch (error) {
  // Playwright exception messages may contain OAuth codes or form field values.
  console.error('OIDC integration failed at stage:', stage, error?.name ?? 'Error');
  process.exitCode = 1;
} finally {
  await browser?.close();
}
