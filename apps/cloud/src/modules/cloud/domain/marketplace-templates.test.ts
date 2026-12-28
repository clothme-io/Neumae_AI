import { describe, expect, it } from 'vitest';
import {
  filterProviderCandidates,
  marketplacePlan,
  matchMarketplaceDraft,
  providerCandidates,
  toggleProviderComparison,
} from './marketplace';
import {
  applyTemplate,
  buildTemplatePlans,
  findTemplate,
  templates,
  filterTemplates,
} from './templates';
import { exampleProject, newProject } from './projects';
import { budgetCents } from './cost-planner';

describe('marketplace planning', () => {
  const request = {
    kind: 'virtual' as const,
    region: 'Canada',
    budget: '42.00',
    provider: 'Hetzner',
  };
  it('includes provider candidates without treating them as verified quotes', () => {
    expect(providerCandidates).toContain('Hostinger');
    expect(filterProviderCandidates('hetz')).toEqual(['Hetzner']);
    expect(marketplacePlan(request)).toMatchObject({ ...request, mode: 'Advanced', name: '' });
    expect(marketplacePlan({ ...request, provider: 'Unknown' })).toBeUndefined();
    expect(marketplacePlan({ ...request, budget: '-1' })).toBeUndefined();
  });
  it('limits comparison to three and supports removal', () => {
    const first = providerCandidates.slice(0, 3);
    expect(toggleProviderComparison(first, providerCandidates[3])).toEqual(first);
    expect(toggleProviderComparison(first, first[0])).toEqual(first.slice(1));
  });
  it('accepts a handoff only within its exact project, environment, kind and token', () => {
    const draft = { ...request, id: 'token', projectId: 'a', environment: 'Development' as const };
    expect(matchMarketplaceDraft(draft, 'token', 'a', 'Development', 'virtual')).toEqual(draft);
    expect(matchMarketplaceDraft(draft, 'token', 'b', 'Development', 'virtual')).toBeUndefined();
    expect(matchMarketplaceDraft(draft, 'token', 'a', 'Production', 'virtual')).toBeUndefined();
    expect(matchMarketplaceDraft(draft, 'wrong', 'a', 'Development', 'virtual')).toBeUndefined();
    expect(matchMarketplaceDraft(draft, 'token', 'a', 'Development', 'gpu')).toBeUndefined();
  });
});
describe('template planning', () => {
  const prefs = {
    name: 'Site',
    region: 'Canada',
    monthlyBudget: '10.01',
    trainingBudget: '150.00',
  };
  it('builds every recipe with unique nodes and local acyclic dependencies', () => {
    for (const template of templates) {
      const nodes = new Map(template.nodes.map((n) => [n.key, n]));
      expect(nodes.size).toBe(template.nodes.length);
      function visit(key: string, path: string[] = []) {
        expect(path).not.toContain(key);
        const node = nodes.get(key);
        expect(node).toBeDefined();
        node?.dependencies.forEach((dep) => visit(dep, [...path, key]));
      }
      template.nodes.forEach((n) => visit(n.key));
      expect(buildTemplatePlans(template, prefs)).toHaveLength(template.nodes.length);
    }
    expect(filterTemplates('AI', 'training')).toHaveLength(1);
  });
  it('applies the template default and preserves a customer-selected markup on every component', () => {
    const web = findTemplate('web-stack')!;
    expect(web.defaultMarkup).toBe('20');
    expect(
      buildTemplatePlans(web, prefs)?.every(({ plan }) => plan.markupPreference === '20'),
    ).toBe(true);
    const training = findTemplate('training-stack')!;
    expect(
      buildTemplatePlans(training, { ...prefs, markupPreference: '15.25' })?.every(
        ({ plan }) => plan.markupPreference === '15.25',
      ),
    ).toBe(true);
    expect(buildTemplatePlans(web, { ...prefs, markupPreference: '9.99' })).toBeUndefined();
    expect(
      buildTemplatePlans({ ...web, defaultMarkup: '9' }, { ...prefs, markupPreference: '20' }),
    ).toBeUndefined();
    const project = newProject('markup', 'Project', 'Empty project', '50')!;
    const result = applyTemplate(project, 'web-stack', 'site', 'Development', {
      ...prefs,
      markupPreference: '10',
    });
    expect(result.services.every((service) => service.infraPlan?.markupPreference === '10')).toBe(
      true,
    );
    expect(result.services[0].templateOrigin).toMatchObject({
      defaultMarkup: '20',
      maintenanceScope: web.maintenanceScope,
    });
  });
  it('splits cents exactly and separates training budget', () => {
    const web = buildTemplatePlans(findTemplate('web-stack')!, prefs)!;
    expect(web.map((n) => n.plan.budget)).toEqual(['3.34', '3.34', '3.33']);
    expect(web.reduce((sum, n) => sum + budgetCents(n.plan.budget)!, 0)).toBe(1001);
    const training = buildTemplatePlans(findTemplate('training-stack')!, prefs)!;
    expect(training.map((n) => [n.budgetUnit, n.plan.budget])).toEqual([
      ['training job', '150.00'],
      ['month', '10.01'],
    ]);
    expect(
      buildTemplatePlans(findTemplate('training-stack')!, { ...prefs, trainingBudget: '' }),
    ).toBeUndefined();
  });
  it('saves atomically with local dependency links and provenance', () => {
    const project = newProject('a', 'Project', 'Empty project', '50')!;
    expect(project).toBeDefined();
    const updated = applyTemplate(project, 'web-stack', 'instance', 'Development', prefs);
    expect(updated.services).toHaveLength(3);
    expect(updated.services[0]).toMatchObject({
      state: 'planned',
      environment: 'Development',
      dependencies: ['instance--db', 'instance--cache'],
      templateOrigin: { id: 'web-stack', instanceId: 'instance' },
    });
    expect(updated.services.every((s) => s.environment === 'Development')).toBe(true);
    expect(applyTemplate(updated, 'web-stack', 'instance', 'Development', prefs)).toBe(updated);
    expect(
      applyTemplate(project, 'web-stack', 'bad', 'Development', {
        ...prefs,
        monthlyBudget: '0.02',
      }),
    ).toBe(project);
    const example = exampleProject();
    expect(applyTemplate(example, 'web-stack', 'bad', 'Development', prefs)).toBe(example);
  });
});
