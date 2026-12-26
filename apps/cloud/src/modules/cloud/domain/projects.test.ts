import { describe, expect, it } from 'vitest';
import { addPlan, exampleProject, exampleUsage, newProject, servicesIn } from './projects';
import { findGoal, initialDraft } from './goals';

describe('Cloud project previews', () => {
  it('validates project name and budget without authorizing charges', () => {
    expect(newProject('p', '   ', 'Empty project', '100')).toBeUndefined();
    expect(newProject('p', 'Example', 'Empty project', '-5')).toBeUndefined();
    const project = newProject('p', ' Example ', 'AI application', '100.00');
    expect(project).toMatchObject({
      name: 'Example',
      budget: '100.00',
      services: [],
      example: false,
    });
  });
  it('keeps illustrative service dependencies and usage isolated by environment', () => {
    const project = exampleProject();
    expect(servicesIn(project, 'Development')).toEqual([]);
    expect(exampleUsage(servicesIn(project, 'Production'))).toBe(4180);
    expect(
      project.services.every((s) =>
        s.dependencies.every((id) => project.services.some((other) => other.id === id)),
      ),
    ).toBe(true);
  });
  it('saves an immutable plan only to the intended environment and ignores duplicate IDs', () => {
    const project = exampleProject();
    const goal = findGoal('database')!;
    const draft = { ...initialDraft(goal), budget: '10.00' };
    const updated = addPlan(project, 'plan', 'database', 'Development', draft);
    expect(servicesIn(project, 'Development')).toEqual([]);
    expect(servicesIn(updated, 'Development')).toMatchObject([
      { id: 'plan', state: 'planned', draft },
    ]);
    expect(exampleUsage(servicesIn(updated, 'Development'))).toBe(0);
    expect(addPlan(updated, 'plan', 'database', 'Development', draft)).toBe(updated);
  });
});
