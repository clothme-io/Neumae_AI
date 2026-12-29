// Disposable browser/OIDC integration only. The independent Lab Next.js BFF
// has its own frontend CI. Here a minimal test-only callback proxy permits the
// real Foundation Labs router and Keycloak confidential client to be exercised.
import { chromium } from '@playwright/test';
import http from 'node:http';

const foundation = 'http://127.0.0.1:3000';
const labs = 'http://127.0.0.1:3002';
const issuer = 'http://127.0.0.1:18090/realms/neumae';
const api = 'http://127.0.0.1:18083';
const password = process.env.IDENTITY_TEST_PASSWORD;
let browser;
let stage = 'test proxy';
const permitted = new Set([
  'auth/login',
  'auth/callback',
  'auth/register',
  'auth/logout',
  'me',
  'sessions',
  'contributors/me',
]);
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, labs);
    if (url.pathname === '/workspace') {
      res.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' });
      return res.end('Lab account callback complete');
    }
    const path = url.pathname.replace(/^\/api\/account\//, '');
    if (!permitted.has(path)) {
      res.writeHead(404);
      return res.end();
    }
    const destination = new URL('/labs/api/v1/account/' + path, api);
    if (path === 'auth/callback') destination.search = url.search;
    const headers = new Headers();
    const selected = (req.headers.cookie ?? '')
      .split(';')
      .filter((c) => /^neumae-local-labs-(session|flow)=/.test(c.trim()))
      .join('; ');
    if (selected) headers.set('cookie', selected);
    if (req.headers.origin) headers.set('origin', req.headers.origin);
    const upstream = await fetch(destination, {
      method: req.method,
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(25000),
    });
    const output = { 'cache-control': 'no-store' };
    for (const key of ['content-type', 'location']) {
      const value = upstream.headers.get(key);
      if (value) output[key] = value;
    }
    const cookies = upstream.headers.getSetCookie();
    if (cookies.length) output['set-cookie'] = cookies;
    res.writeHead(upstream.status, output);
    res.end(Buffer.from(await upstream.arrayBuffer()));
  } catch {
    res.writeHead(503);
    res.end();
  }
});
function check(condition, message) {
  if (!condition) throw new Error(message);
}
try {
  check(password, 'Disposable seed missing');
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(3002, '127.0.0.1', resolve);
  });
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  async function logIn(origin, target) {
    await page.goto(origin + '/api/account/auth/login');
    const form = page.locator('#kc-form-login');
    // A pre-existing Keycloak SSO session may redirect without showing a form.
    await Promise.race([
      form.waitFor({ state: 'visible', timeout: 45000 }),
      page.waitForURL(target, { timeout: 45000 }),
    ]);
    if (await form.isVisible()) {
      check(page.url().startsWith(issuer + '/'), 'Unexpected credential destination');
      await form.locator('#username').fill('local-test');
      await form.locator('#password').fill(password);
      await form.locator('#kc-login').click();
    }
    await page.waitForURL(target, { timeout: 45000 });
  }
  stage = 'Foundation browser login';
  await logIn(foundation, foundation + '/workspaces');
  const foundationAccount = await context.request.get(foundation + '/api/account/me');
  check(foundationAccount.status() === 200, 'Foundation account unavailable');
  const f = await foundationAccount.json();
  stage = 'Labs independent browser login';
  check(
    (await context.request.get(labs + '/api/account/me')).status() === 401,
    'Lab accepted Foundation session',
  );
  await logIn(labs, labs + '/workspace');
  const labAccount = await context.request.get(labs + '/api/account/me');
  check(labAccount.status() === 200, 'Lab account unavailable');
  check(
    (await labAccount.json()).identity.id === f.identity.id,
    'Foundation identity continuity failed',
  );
  check(
    (await context.request.get(labs + '/api/account/contributors/me')).status() === 200,
    'Contributor API unavailable',
  );
  stage = 'cross-audience replay';
  const cookies = await context.cookies();
  const foundationCookie = cookies.find((c) => c.name === 'neumae-local-foundation-session');
  const labCookie = cookies.find((c) => c.name === 'neumae-local-labs-session');
  check(
    foundationCookie && labCookie && foundationCookie.value !== labCookie.value,
    'Independent cookies not issued',
  );
  const fReplay = await fetch(api + '/labs/api/v1/account/me', {
    headers: { cookie: 'neumae-local-labs-session=' + foundationCookie.value },
  });
  const lReplay = await fetch(api + '/api/v1/account/me', {
    headers: { cookie: 'neumae-local-foundation-session=' + labCookie.value },
  });
  check(fReplay.status === 401 && lReplay.status === 401, 'Credential replay accepted');
  stage = 'Lab control-plane boundary';
  const labHeaders = { cookie: 'neumae-local-labs-session=' + labCookie.value };
  const profilesPath = '/labs/api/v1/account/runtime/profiles';
  const profiles = await fetch(api + profilesPath, { headers: labHeaders });
  check(profiles.status === 200, 'Lab runtime recipe catalog unavailable');
  check(
    (await profiles.json()).every((p) => p.execution_enabled === false),
    'Live execution advertised',
  );
  check((await fetch(api + profilesPath)).status === 401, 'Anonymous runtime catalog accepted');
  const executionsPath =
    '/labs/api/v1/account/tenants/00000000-0000-4000-8000-000000000001/workspaces/00000000-0000-4000-8000-000000000002/executions';
  check(
    (await fetch(api + executionsPath, { method: 'POST', headers: labHeaders })).status === 405,
    'Lab execution submission enabled',
  );
  check(
    (await fetch(api + executionsPath, { headers: labHeaders })).status === 404,
    'Foreign workspace execution list accepted',
  );
  check(
    (
      await fetch(api + '/labs/api/v1/account/proposals', {
        headers: { cookie: 'neumae-local-labs-session=' + foundationCookie.value },
      })
    ).status === 401,
    'Proposal API accepted Foundation credentials',
  );
  stage = 'Private artifact access boundary';
  const privateArtifactPath = executionsPath.replace(/executions$/, 'private-artifacts');
  check(
    (await fetch(api + privateArtifactPath)).status === 401,
    'Anonymous private artifact listing accepted',
  );
  check(
    (await fetch(api + privateArtifactPath, { headers: labHeaders })).status === 404,
    'Foreign tenant private artifact list accepted',
  );
  check(
    (
      await fetch(api + privateArtifactPath, {
        headers: { cookie: 'neumae-local-labs-session=' + foundationCookie.value },
      })
    ).status === 401,
    'Private artifacts accepted Foundation credentials',
  );
  check(
    (
      await fetch(api + privateArtifactPath.replace(/^\/labs/, ''), {
        headers: { cookie: 'neumae-local-foundation-session=' + foundationCookie.value },
      })
    ).status === 404,
    'Foundation router exposed private Lab artifacts',
  );
  stage = 'Lab logout and closed registration';
  check(
    (
      await context.request.get(labs + '/api/account/auth/register', { maxRedirects: 0 })
    ).status() === 403,
    'Lab registration was enabled',
  );
  check(
    (
      await context.request.post(labs + '/api/account/auth/logout', { headers: { Origin: labs } })
    ).status() === 204,
    'Lab logout failed',
  );
  check(
    (await context.request.get(labs + '/api/account/me')).status() === 401,
    'Revoked Lab authentication accepted',
  );
  check(
    (await context.request.get(foundation + '/api/account/me')).status() === 200,
    'Lab logout revoked Foundation',
  );
  console.log(
    'Real Labs OIDC login, contributor state, cross-audience replay and independent logout passed.',
  );
} catch (error) {
  // Never print OAuth callback URLs, credentials, response payloads or tokens.
  console.error('Labs OIDC integration failed at stage:', stage, error?.name ?? 'Error');
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.close();
}
