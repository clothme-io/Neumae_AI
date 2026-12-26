import { expect, it } from 'vitest';
import {
  flagship,
  homeSections,
  isCommunitySectionAvailable,
  parseHomeSection,
  publicHomeHref,
  publicProjectHref,
} from './project';

it('keeps community tabs in the homepage and defaults invalid query values to overview', () => {
  for (const section of homeSections) {
    expect(parseHomeSection(section)).toBe(
      isCommunitySectionAvailable(section) ? section : 'overview',
    );
    expect(publicHomeHref(section)).toBe(section === 'overview' ? '/' : '/?tab=' + section);
  }
  for (const invalid of [
    undefined,
    null,
    ['models', 'roadmap'],
    'invalid',
    '/project',
    'research',
  ]) {
    expect(parseHomeSection(invalid)).toBe('overview');
  }
  expect(publicProjectHref('overview')).toBe('/project');
  expect(publicProjectHref('roadmap')).toBe('/project/roadmap');
});

it('retains disabled sections and the canonical model name without using it as the public title', () => {
  expect(homeSections).toContain('roadmap');
  expect(homeSections).toContain('improvements');
  expect(isCommunitySectionAvailable('roadmap')).toBe(false);
  expect(isCommunitySectionAvailable('improvements')).toBe(false);
  expect(isCommunitySectionAvailable('models')).toBe(true);
  expect(flagship.name).toBe('Oba');
  expect(flagship.publicTitle).toBe('Our first frontier language model');
  expect(flagship.publicTitle).not.toContain(flagship.name);
  expect(flagship.developmentStatus).toBe('Under development');
});
