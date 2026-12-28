import { afterEach, describe, expect, it, vi } from 'vitest';
import { createConnectedCloudRepository } from './connected-cloud-api';
import { budgetMinor, budgetDollars } from '../application/connected-cloud-repository';

const a = '00000000-0000-4000-8000-000000000001';
const b = '00000000-0000-4000-8000-000000000002';
const c = '00000000-0000-4000-8000-000000000003';
const repository = createConnectedCloudRepository({ tenantId: a, workspaceId: b, identityId: c });
afterEach(() => vi.unstubAllGlobals());
describe('connected Cloud data', () => {
  it('uses explicit scope and same-origin no-store transport', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json([]));
    vi.stubGlobal('fetch', fetch);
    const signal = new AbortController().signal;
    await repository.list(signal);
    expect(fetch).toHaveBeenCalledWith(
      '/api/account/tenants/' + a + '/workspaces/' + b + '/cloud/projects',
      expect.objectContaining({ credentials: 'same-origin', cache: 'no-store', signal }),
    );
  });
  it('does not fall back to preview on denied or unavailable service', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 403 }));
    vi.stubGlobal('fetch', fetch);
    await expect(repository.list()).rejects.toThrow('permission');
  });
  it('sends exact create payload and request ID', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({}));
    vi.stubGlobal('fetch', fetch);
    const input = {
      request_id: c,
      name: 'Test',
      kind: 'empty',
      budget_usd_minor: '101',
      budget_threshold: '80',
    } as const;
    await repository.create(input);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/projects$/),
      expect.objectContaining({ method: 'POST', body: JSON.stringify(input) }),
    );
  });
  it('rejects malformed scopes and resource references before fetch', () => {
    expect(() =>
      createConnectedCloudRepository({ tenantId: '../other', workspaceId: b, identityId: c }),
    ).toThrow();
    expect(() => repository.detail('../others')).toThrow();
  });
  it('converts decimal budgets without binary rounding or fabricated zero', () => {
    expect(budgetMinor('1.01')).toBe('101');
    expect(budgetDollars('101')).toBe('1.01');
    expect(budgetMinor('')).toBe('');
    expect(() => budgetMinor('0')).toThrow();
    expect(() => budgetMinor('1.009')).toThrow();
  });
});
