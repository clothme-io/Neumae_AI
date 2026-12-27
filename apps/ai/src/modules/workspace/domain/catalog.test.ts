import { describe, expect, it } from 'vitest';
import { studios, findStudio, resolveTab, tabHref } from './catalog';
import { groups, workspaceHref } from './navigation';
describe('AI workspace route catalog', () => {
  it('contains every planned navigation environment without collisions', () => {
    const keys = groups.flatMap((group) => group.links.map((link) => link.key));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.filter((key) => key !== 'overview').sort()).toEqual(Object.keys(studios).sort());
    expect(workspaceHref('overview')).toBe('/workspace');
    for (const [key, studio] of Object.entries(studios)) {
      expect(resolveTab(studio)?.slug).toBe(key === 'research' ? 'workspaces' : 'overview');
      expect(new Set(studio.tabs.map((tab) => tab.slug)).size).toBe(studio.tabs.length);
      for (const tab of studio.tabs) {
        expect(resolveTab(studio, tab.slug)).toBe(tab);
        expect(tabHref(key, tab)).toMatch(/^\/workspace\/[a-z-]+(\/[a-z-]+)?$/);
        expect(new Set(tab.records.map((r) => r.id)).size).toBe(tab.records.length);
      }
    }
  });
  it('denies unknown or inherited keys', () => {
    expect(findStudio('unknown')).toBeUndefined();
    expect(findStudio('constructor')).toBeUndefined();
    expect(resolveTab(studios.training, 'unknown')).toBeUndefined();
  });
});
