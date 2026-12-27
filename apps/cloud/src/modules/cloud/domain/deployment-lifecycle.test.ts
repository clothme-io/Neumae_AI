import { describe, expect, it } from 'vitest';
import {
  deploymentPlans,
  examplePaths,
  exampleScenarios,
  nextExampleStep,
  transitionExample,
  type DeploymentState,
} from './deployment-lifecycle';
import { newProject, addInfraPlan, exampleProject } from './projects';
import { initialInfraPlan } from './infra-plans';
describe('deployment presentation', () => {
  it('follows each illustrative lifecycle and stops at terminal states', () => {
    for (const scenario of exampleScenarios) {
      let history: readonly DeploymentState[] = ['queued'];
      for (let i = 1; i < examplePaths[scenario].length; i++)
        history = nextExampleStep(scenario, history);
      expect(history).toEqual(examplePaths[scenario]);
      expect(nextExampleStep(scenario, history)).toBe(history);
      expect(transitionExample(history, 'running')).toBe(history);
    }
  });
  it('rejects jumps, mismatched example paths, and empty histories', () => {
    const queued = ['queued'] as const;
    expect(transitionExample(queued, 'completed')).toBe(queued);
    const failed = ['queued', 'provisioning', 'failed'] as const;
    expect(nextExampleStep('Successful training job', failed)).toBe(failed);
    const empty = [] as const;
    expect(nextExampleStep('Cancelled job', empty)).toBe(empty);
  });
  it('only includes saved plans in the selected project and environment, excluding example services', () => {
    const p = newProject('a', 'Test', 'Empty project', '100')!;
    const infra = { ...initialInfraPlan('virtual'), name: 'Server', budget: '10' };
    const project = addInfraPlan(
      addInfraPlan(p, 'dev', 'Development', infra),
      'prod',
      'Production',
      infra,
    );
    expect(
      deploymentPlans([project, exampleProject()], '', 'Production', '').map((r) => r.service.id),
    ).toEqual(['prod']);
    expect(deploymentPlans([project], 'a', 'Development', 'dev').map((r) => r.service.id)).toEqual([
      'dev',
    ]);
    expect(deploymentPlans([project], 'other', 'Development', '')).toEqual([]);
    expect(deploymentPlans([project], 'a', 'Production', 'dev')).toEqual([]);
  });
});
