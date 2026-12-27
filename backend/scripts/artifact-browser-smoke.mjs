// Connected UI contract smoke test. Intercept account endpoints with explicit test fixtures;
// real authorization, storage integrity and database isolation are exercised by Rust tests.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

const origin = process.env.NEUMAE_ARTIFACT_BROWSER_ORIGIN || 'http://127.0.0.1:3000';
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox'],
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  const identity = {
    id: '00000000-0000-4000-8000-000000000001',
    display_name: 'Artifact test fixture',
    email: 'fixture@example.test',
  };
  const project = {
    id: '00000000-0000-4000-8000-000000000002',
    owner_id: identity.id,
    name: 'Model fixture',
    summary: 'Synthetic test fixture',
  };
  const version = {
    id: '00000000-0000-4000-8000-000000000003',
    model_id: project.id,
    version: '0.1.0',
    card: 'Fixture card',
    license: 'Apache-2.0',
    intended_use: 'Research test',
    limitations: 'Synthetic only',
    evaluation: 'Fixture evaluation',
    artifact_name: 'fixture.safetensors',
    artifact_format: 'safetensors',
    artifact_sha256: 'a'.repeat(64),
    artifact_bytes: '4',
    status: 'draft',
  };
  let artifact = {
    state: 'not-uploaded',
    uploaded_bytes: '0',
    next_chunk: '0',
    chunk_bytes: '4194304',
    available: true,
  };
  let releases = [];
  await page.route('**/api/account/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/account/me'))
      return route.fulfill({
        json: {
          identity,
          tenants: [{ id: 't', name: 'Community', kind: 'community', role: 'owner' }],
          workspaces: [],
          completed_paths: [],
        },
      });
    if (path.endsWith('/models/manage'))
      return route.fulfill({
        json: { roles: ['model-author'], projects: [project], versions: [version], events: [] },
      });
    if (path.endsWith('/models/registry')) return route.fulfill({ json: releases });
    if (path.endsWith('/artifact')) return route.fulfill({ json: artifact });
    if (path.endsWith('/chunks/0') && request.method() === 'PUT') {
      assert.deepEqual(request.postDataBuffer(), Buffer.from([0, 255, 128, 42]));
      artifact = { ...artifact, state: 'uploading', uploaded_bytes: '4', next_chunk: '1' };
      return route.fulfill({ status: 204 });
    }
    if (path.endsWith('/artifact/verify') && request.method() === 'POST') {
      artifact = { ...artifact, state: 'verified' };
      return route.fulfill({ status: 202 });
    }
    if (path.endsWith('/actions') && request.method() === 'POST') {
      assert.equal(artifact.state, 'verified');
      assert.equal(request.postDataJSON().action, 'submit');
      version.status = 'submitted';
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ status: 404 });
  });
  await page.goto(origin + '/labs/models');
  await page.getByRole('heading', { name: 'Model registry & releases' }).waitFor();
  await page.getByRole('heading', { name: 'Model weights' }).waitFor();
  await page.getByText('Not uploaded · 0 / 4 bytes').waitFor();
  assert.equal(await page.getByText('submit', { exact: true }).count(), 0);
  await page.getByLabel('Select the recorded weight file').setInputFiles({
    name: 'fixture.safetensors',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from([0, 255, 128, 42]),
  });
  await page.getByRole('button', { name: 'Upload or resume' }).click();
  await page.getByRole('button', { name: 'Verify uploaded weights' }).click();
  await page.getByText('submit', { exact: true }).click();
  await page.getByLabel('Decision rationale and evidence').fill('Fixture verification evidence');
  await page.getByRole('button', { name: 'Confirm submit' }).click();
  await page.getByRole('heading', { name: /0.1.0 submitted/ }).waitFor();
  await page.goto(origin + '/?tab=models');
  await page
    .getByText('Our first frontier language model is under development.', { exact: true })
    .waitFor();
  releases = [
    {
      ...version,
      name: project.name,
      summary: project.summary,
      artifact_available: true,
      published_at: '2026-12-26T00:00:00Z',
    },
  ];
  await page.reload();
  await page.getByRole('heading', { name: 'Model fixture · 0.1.0' }).waitFor();
  await page.getByRole('link', { name: 'Command-line verifier' }).waitFor();
  await page.getByText('Live inference is not connected.', { exact: true }).first().waitFor();
  console.log(
    'Browser fixture: gated submission, file upload, verification, public availability passed.',
  );
} finally {
  await browser.close();
}
