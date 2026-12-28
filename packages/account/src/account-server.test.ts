import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { proxyAccount } from './account-server';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function connected() {
  vi.stubEnv('NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE', 'connected');
  vi.stubEnv('NEUMAE_ACCOUNT_MODE', 'connected');
  vi.stubEnv('NEUMAE_ACCOUNT_API_URL', 'http://127.0.0.1:8080');
}

describe('same-origin account proxy', () => {
  it('fails closed unless both account flags are enabled', async () => {
    connected();
    vi.stubEnv('NEUMAE_ACCOUNT_MODE', 'disabled');
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const response = await proxyAccount(
      new Request('http://app.test/api/account/me'),
      ['me'],
      'foundation',
    );
    expect(response.status).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('rejects endpoints outside the account allowlist', async () => {
    connected();
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const response = await proxyAccount(
      new Request('http://app.test/api/account/anything'),
      ['anything'],
      'cloud',
    );
    expect(response.status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('allowlists exact organization, workspace and membership routes only', async () => {
    connected();
    const tenant = '00000000-0000-4000-8000-000000000001';
    const workspace = '00000000-0000-4000-8000-000000000002';
    const member = '00000000-0000-4000-8000-000000000003';
    const fetch = vi.fn().mockImplementation(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    const cases = [
      ['POST', 'tenants'],
      ['PATCH', 'tenants/' + tenant],
      ['POST', 'tenants/' + tenant + '/workspaces'],
      ['GET', 'tenants/' + tenant + '/workspaces/' + workspace],
      ['PATCH', 'tenants/' + tenant + '/workspaces/' + workspace],
      ['GET', 'tenants/' + tenant + '/invitations'],
      ['DELETE', 'tenants/' + tenant + '/members/' + member],
      ['DELETE', 'tenants/' + tenant + '/workspaces/' + workspace + '/members/' + member],
    ];
    for (const [method, path] of cases) {
      expect(
        (
          await proxyAccount(
            new Request('http://app.test/api/account/' + path, { method }),
            path!.split('/'),
            'cloud',
          )
        ).status,
      ).toBe(204);
    }
    expect(fetch).toHaveBeenCalledTimes(cases.length);
    for (const [method, path] of [
      ['DELETE', 'tenants/' + tenant],
      ['POST', 'tenants/not-a-uuid/workspaces'],
      ['GET', 'tenants/' + tenant + '/workspaces/' + workspace + '/secrets'],
    ]) {
      expect(
        (
          await proxyAccount(
            new Request('http://app.test/api/account/' + path, { method }),
            path!.split('/'),
            'cloud',
          )
        ).status,
      ).toBe(404);
    }
    expect(fetch).toHaveBeenCalledTimes(cases.length);
  });
  it('restricts Cloud planning routes to the Cloud surface and exact scoped paths', async () => {
    connected();
    const id = '00000000-0000-4000-8000-000000000001';
    const base = 'tenants/' + id + '/workspaces/' + id + '/cloud/';
    const fetch = vi.fn().mockImplementation(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    const routes = [
      ['GET', 'projects'],
      ['POST', 'projects'],
      ['GET', 'projects/' + id],
      ['PATCH', 'projects/' + id],
      ['POST', 'projects/' + id + '/environments'],
      ['POST', 'projects/' + id + '/services'],
      ['GET', 'providers'],
      ['GET', 'pricing/policies'],
      ['GET', 'templates'],
    ];
    for (const [method, suffix] of routes) {
      const path = base + suffix;
      for (const surface of ['foundation', 'cloud'] as const) {
        const r = await proxyAccount(
          new Request('http://app.test/api/account/' + path, { method }),
          path.split('/'),
          surface,
        );
        expect(r.status).toBe(surface === 'cloud' ? 204 : 404);
      }
    }
    for (const suffix of [
      'projects/not-a-uuid',
      'credential-slots',
      'projects/' + id + '/deployments',
      'billing/reservations',
    ]) {
      const path = base + suffix;
      expect(
        (
          await proxyAccount(
            new Request('http://app.test/api/account/' + path),
            path.split('/'),
            'cloud',
          )
        ).status,
      ).toBe(404);
    }
    expect(fetch).toHaveBeenCalledTimes(routes.length);
  });
  it('only exposes the exact contributor programme routes on Foundation', async () => {
    connected();
    const fetch = vi.fn().mockImplementation(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    const id = '00000000-0000-4000-8000-000000000001';
    for (const [method, path] of [
      ['GET', 'contributors/me'],
      ['GET', 'contributors/directory'],
      ['POST', 'contributors/applications'],
      ['POST', 'contributors/review/' + id + '/actions'],
      ['PATCH', 'contributors/members/' + id + '/designation'],
    ]) {
      for (const surface of ['foundation', 'cloud'] as const) {
        const result = await proxyAccount(
          new Request('http://app.test/api/account/' + path, { method }),
          path!.split('/'),
          surface,
        );
        expect(result.status).toBe(surface === 'foundation' ? 204 : 404);
      }
    }
    expect(fetch).toHaveBeenCalledTimes(5);
  });
  it('forwards only the selected surface cookies and leaves redirects to the browser', async () => {
    connected();
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 303, headers: { location: '/workspaces' } }));
    vi.stubGlobal('fetch', fetch);
    const response = await proxyAccount(
      new Request('http://app.test/api/account/auth/callback?state=test&code=test', {
        headers: {
          cookie:
            'neumae-local-foundation-flow=state; neumae-local-cloud-session=other; unrelated=private',
        },
      }),
      ['auth', 'callback'],
      'foundation',
    );
    expect(response.status).toBe(303);
    const [url, options] = fetch.mock.calls[0]!;
    expect(String(url)).toBe(
      'http://127.0.0.1:8080/api/v1/account/auth/callback?state=test&code=test',
    );
    expect(options.headers.get('cookie')).toBe('neumae-local-foundation-flow=state');
    expect(options.redirect).toBe('manual');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
  it('forwards binary bytes only for Foundation artifact routes and bounds their size', async () => {
    connected();
    const fetch = vi.fn().mockImplementation(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    const path = 'models/versions/00000000-0000-4000-8000-000000000001/artifact/chunks/0';
    const request = (data: Uint8Array<ArrayBuffer>) =>
      new Request('http://app.test/api/account/' + path, {
        method: 'PUT',
        headers: { 'content-type': 'application/octet-stream' },
        body: data,
      });
    const bytes = new Uint8Array([0, 255, 128, 42]);
    expect((await proxyAccount(request(bytes), path.split('/'), 'foundation')).status).toBe(204);
    expect(fetch.mock.calls[0]![1].body).toEqual(bytes);
    expect((await proxyAccount(request(bytes), path.split('/'), 'cloud')).status).toBe(404);
    expect(
      (
        await proxyAccount(
          request(new Uint8Array(4 * 1024 * 1024 + 1)),
          path.split('/'),
          'foundation',
        )
      ).status,
    ).toBe(413);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('allows exact model registry routes only on Foundation', async () => {
    connected();
    const fetch = vi.fn().mockImplementation(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    const id = '00000000-0000-4000-8000-000000000001';
    for (const [method, path] of [
      ['GET', 'models/registry'],
      ['GET', 'models/manage'],
      ['POST', 'models/projects'],
      ['POST', 'models/projects/' + id + '/versions'],
      ['POST', 'models/versions/' + id + '/actions'],
    ]) {
      for (const surface of ['foundation', 'cloud'] as const) {
        const result = await proxyAccount(
          new Request('http://app.test/api/account/' + path, { method }),
          path!.split('/'),
          surface,
        );
        expect(result.status).toBe(surface === 'foundation' ? 204 : 404);
      }
    }
    expect(fetch).toHaveBeenCalledTimes(5);
  });
});
