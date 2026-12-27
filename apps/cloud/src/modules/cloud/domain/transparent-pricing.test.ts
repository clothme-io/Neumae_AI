import { describe, expect, it } from 'vitest';
import { markupBasisPoints, transparentPrice } from './transparent-pricing';
import { marketplacePlan, validMarketplaceRequirements } from './marketplace';
import { validInfraPlan } from './infra-plans';
import { applySimulatedAction, initialSimulatedService } from './service-management';
import { validSubmission } from './template-submission';
describe('transparent markup', () => {
  it('shows provider cost and flexible fee without confusing markup with margin', () => {
    expect(transparentPrice(10000, '10')).toEqual({
      providerCents: 10000,
      feeCents: 1000,
      totalCents: 11000,
    });
    expect(transparentPrice(10000, '20')).toEqual({
      providerCents: 10000,
      feeCents: 2000,
      totalCents: 12000,
    });
    expect(transparentPrice(1, '10')).toEqual({ providerCents: 1, feeCents: 1, totalCents: 2 });
    expect(transparentPrice(0, '10')?.totalCents).toBe(0);
    expect(markupBasisPoints('10.25')).toBe(1025);
    for (const input of ['9.99', '-10', '1e2', '', '10.001', '1000.01'])
      expect(transparentPrice(1000, input)).toBeUndefined();
    expect(transparentPrice(-1, '10')).toBeUndefined();
    expect(transparentPrice(Number.MAX_SAFE_INTEGER, '10')).toBeUndefined();
  });
  it('passes only valid markup preferences to existing configuration', () => {
    const input = {
      kind: 'virtual' as const,
      region: 'Canada',
      provider: 'Hetzner',
      budget: '100',
      markupPreference: '17.50',
    };
    expect(validMarketplaceRequirements(input)).toBe(true);
    const plan = marketplacePlan(input)!;
    expect(plan.markupPreference).toBe('17.50');
    expect(validInfraPlan({ ...plan, name: 'Server' })).toBe(true);
    expect(validInfraPlan({ ...plan, name: 'Server', markupPreference: '5' })).toBe(false);
    expect(marketplacePlan({ ...input, markupPreference: '9' })).toBeUndefined();
  });
});
describe('management and contribution previews', () => {
  it('only permits explicit fictional actions and preserves terminal state', () => {
    const running = applySimulatedAction(initialSimulatedService, { type: 'start' });
    expect(running.status).toBe('running');
    expect(applySimulatedAction(running, { type: 'delete' })).toBe(running);
    const stopped = applySimulatedAction(running, { type: 'stop' });
    const resized = applySimulatedAction(stopped, { type: 'resize', size: 'Large' });
    expect(resized.size).toBe('Large');
    const deleted = applySimulatedAction(resized, { type: 'delete' });
    expect(deleted.status).toBe('deleted');
    expect(applySimulatedAction(deleted, { type: 'start' })).toBe(deleted);
  });
  it('requires a known base recipe, valid license and metadata', () => {
    const input = {
      title: 'Web recipe',
      description: 'Web app',
      baseTemplate: 'web-stack',
      license: 'MIT',
      reviewNotes: '',
      defaultMarkup: '10',
      maintenanceScope: '',
    };
    expect(validSubmission(input)).toBe(true);
    expect(validSubmission({ ...input, defaultMarkup: '9.99' })).toBe(false);
    expect(validSubmission({ ...input, defaultMarkup: '25' })).toBe(false);
    expect(
      validSubmission({
        ...input,
        defaultMarkup: '25',
        maintenanceScope: 'Security and compatibility updates',
      }),
    ).toBe(true);
    expect(validSubmission({ ...input, baseTemplate: 'arbitrary-code' })).toBe(false);
    expect(validSubmission({ ...input, license: 'unknown' })).toBe(false);
    expect(validSubmission({ ...input, title: ' ' })).toBe(false);
  });
});
