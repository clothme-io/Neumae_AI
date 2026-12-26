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
});
