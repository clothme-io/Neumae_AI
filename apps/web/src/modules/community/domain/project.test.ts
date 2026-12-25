import { expect, it } from 'vitest';
import { homeSections, parseHomeSection, publicHomeHref, publicProjectHref } from './project';

it('keeps community tabs in the homepage and defaults invalid query values to overview', () => {
  for (const section of homeSections) {
    expect(parseHomeSection(section)).toBe(section);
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
