'use client';

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check } from 'lucide-react';
import { Alert, Button, Card, Field, Select, TextField, buttonClass } from '@neumae/ui';
import { resolveScope, usePreview, WorkspaceDirectory } from '@neumae/account/tenancy';
import {
  aiDetailHref,
  aiHref,
  accessScopes,
  dataSources,
  initialAIPlan,
  modelSources,
  trafficLevels,
  trainingObjectives,
  validAIIdentity,
  validAIPlan,
  type AIKind,
  type AIPlan,
} from '../domain/ai-plans';
import { preferences, regions, validBudget } from '../domain/goals';
import { environments, isEnvironment, type Environment, type Project } from '../domain/projects';
import { useCloudProjects } from './project-preview';
import { UnavailableAI } from './cloud-ai';

export function CloudAICreate({
  kind,
  projectId,
  environment,
}: {
  kind: AIKind;
  projectId?: string;
  environment?: string;
}) {
  const { state } = usePreview();
  const scope = resolveScope(state, state.active);
  const { projects, saveAIPlan } = useCloudProjects();
  if (!state.identityId || scope?.workspace.product !== 'cloud')
    return <WorkspaceDirectory product="cloud" />;
  if (
    (projectId && !projects.some((project) => project.id === projectId)) ||
    (environment && !isEnvironment(environment))
  )
    return <UnavailableAI />;
  if (!projects.length)
    return (
      <div className="page-stack">
        <Link className="cloud-back-link" href="/cloud/ai">
          <ArrowLeft size={16} aria-hidden="true" /> Back to AI workspace
        </Link>
        <h1>Create a project first</h1>
        <p className="lead">
          Your model plans belong to a project and environment. No infrastructure will be created.
        </p>
        <Link className={buttonClass()} href="/cloud/projects">
          Go to projects
        </Link>
      </div>
    );
  return (
    <AIWizard
      key={
        state.identityId +
        ':' +
        scope.workspace.id +
        ':' +
        kind +
        ':' +
        (projectId ?? '') +
        ':' +
        (environment ?? '')
      }
      kind={kind}
      projects={projects}
      initialProject={projectId}
      initialEnvironment={environment}
      saveAIPlan={saveAIPlan}
    />
  );
}
function Choices({
  legend,
  name,
  choices,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  choices: readonly string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="cloud-plan-choices">
      <legend className="cloud-ai-legend">{legend}</legend>
      {choices.map((choice) => (
        <label key={choice} className="cloud-plan-option">
          <input
            type="radio"
            name={name}
            value={choice}
            checked={value === choice}
            onChange={() => onChange(choice)}
          />
          <span>{choice}</span>
        </label>
      ))}
    </fieldset>
  );
}
function AIWizard({
  kind,
  projects,
  initialProject,
  initialEnvironment,
  saveAIPlan,
}: {
  kind: AIKind;
  projects: readonly Project[];
  initialProject?: string;
  initialEnvironment?: string;
  saveAIPlan: ReturnType<typeof useCloudProjects>['saveAIPlan'];
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [projectId, setProjectId] = useState(initialProject ?? '');
  const [env, setEnv] = useState<Environment>(
    initialEnvironment && isEnvironment(initialEnvironment) ? initialEnvironment : 'Production',
  );
  const [plan, setPlan] = useState<AIPlan>(() => initialAIPlan(kind));
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const steps =
    kind === 'train' ? ['Model', 'Data', 'Training', 'Review'] : ['Model', 'Usage', 'Review'];
  const review = steps.length - 1;
  const project = projects.find((item) => item.id === projectId);
  const budgetLabel =
    kind === 'train' ? 'Maximum training budget (USD)' : 'Maximum monthly budget (USD)';
  const back = aiHref(undefined, initialProject, initialEnvironment);
  function move(next: number) {
    setError(false);
    setStep(next);
    requestAnimationFrame(() => stepHeading.current?.focus());
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (step === 0 && (!project || !validAIIdentity(plan))) {
      setError(true);
      return;
    }
    if (step === review - 1 && !validAIPlan(plan)) {
      setError(true);
      return;
    }
    if (step < review) move(step + 1);
    else if (!saved) {
      const id = saveAIPlan(projectId, env, plan);
      if (id) {
        setSaved(true);
        router.push(aiDetailHref(projectId, id));
      } else setSaveError(true);
    }
  }
  function updateCommon(
    key: 'name' | 'modelSource' | 'budget' | 'region' | 'preference',
    value: string,
  ) {
    setPlan((current) => ({ ...current, [key]: value }));
  }
  return (
    <div className="page-stack cloud-ai-page">
      <Link className="cloud-back-link" href={back}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to AI workspace
      </Link>
      <div className="page-heading">
        <div>
          <h1>{kind === 'train' ? 'Train a model' : 'Serve a model'}</h1>
          <p className="lead">
            {kind === 'train'
              ? 'Create your own intelligence.'
              : 'Make your intelligence available to your applications.'}
          </p>
        </div>
      </div>
      <Alert title="Configuration preview">
        Selections are preferences only. A compatible model, authorized data or artifact, eligible
        infrastructure and a real quote are required before any paid operation.
      </Alert>
      <ol className="cloud-plan-steps" aria-label="AI creation steps">
        {steps.map((name, index) => (
          <li
            key={name}
            aria-current={index === step ? 'step' : undefined}
            className={index === step ? 'cloud-plan-current' : ''}
          >
            <span aria-hidden="true">{index < step ? <Check size={14} /> : index + 1}</span>
            {name}
          </li>
        ))}
      </ol>
      <div className="cloud-plan-grid">
        <form className="cloud-plan-form" noValidate onSubmit={submit}>
          {step === 0 && (
            <>
              <h2 tabIndex={-1} ref={stepHeading}>
                How would you like to start?
              </h2>
              <Field
                id="ai-plan-project"
                label="Project"
                error={error && !project ? 'Choose a project.' : undefined}
              >
                <Select
                  id="ai-plan-project"
                  value={projectId}
                  onChange={(event) => setProjectId(event.target.value)}
                  aria-invalid={error && !project}
                  aria-describedby={error && !project ? 'ai-plan-project-error' : undefined}
                >
                  <option value="">Choose a project</option>
                  {projects.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="ai-plan-environment" label="Environment">
                <Select
                  id="ai-plan-environment"
                  value={env}
                  onChange={(event) => {
                    if (isEnvironment(event.target.value)) setEnv(event.target.value);
                  }}
                >
                  {environments.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </Select>
              </Field>
              <TextField
                id="ai-plan-name"
                label={kind === 'train' ? 'Training plan name' : 'Serving plan name'}
                required
                maxLength={80}
                value={plan.name}
                onChange={(event) => updateCommon('name', event.target.value)}
                error={error && !plan.name.trim() ? 'Enter a name.' : undefined}
              />
              <Choices
                legend="Model source preference"
                name="model-source"
                choices={modelSources}
                value={plan.modelSource}
                onChange={(value) => updateCommon('modelSource', value)}
              />
              <p className="muted-copy">
                No model is selected or imported. The verified Cloud model catalog is not connected.
              </p>
            </>
          )}
          {kind === 'train' && plan.kind === 'train' && step === 1 && (
            <>
              <h2 tabIndex={-1} ref={stepHeading}>
                What will your model learn from?
              </h2>
              <Choices
                legend="Data source preference"
                name="data-source"
                choices={dataSources}
                value={plan.dataSource}
                onChange={(value) =>
                  setPlan((current) =>
                    current.kind === 'train' ? { ...current, dataSource: value } : current,
                  )
                }
              />
              <Alert title="Private data">
                No files are uploaded or accessed. Private training data is not authorized for
                public-model improvement by saving a plan.
              </Alert>
            </>
          )}
          {step === review - 1 && (
            <>
              <h2 tabIndex={-1} ref={stepHeading}>
                {kind === 'train'
                  ? 'What should your model be good at?'
                  : 'How will you use your model?'}
              </h2>
              {plan.kind === 'train' ? (
                <Choices
                  legend="Training objective"
                  name="training-objective"
                  choices={trainingObjectives}
                  value={plan.objective}
                  onChange={(value) =>
                    setPlan((current) =>
                      current.kind === 'train' ? { ...current, objective: value } : current,
                    )
                  }
                />
              ) : (
                <>
                  <Choices
                    legend="Who will use this model?"
                    name="endpoint-access"
                    choices={accessScopes}
                    value={plan.access}
                    onChange={(value) =>
                      setPlan((current) =>
                        current.kind === 'serve' ? { ...current, access: value } : current,
                      )
                    }
                  />
                  <Choices
                    legend="Expected usage"
                    name="endpoint-traffic"
                    choices={trafficLevels}
                    value={plan.traffic}
                    onChange={(value) =>
                      setPlan((current) =>
                        current.kind === 'serve' ? { ...current, traffic: value } : current,
                      )
                    }
                  />
                </>
              )}
              <Choices
                legend="Performance preference"
                name="ai-preference"
                choices={preferences.map((item) => item.value)}
                value={plan.preference}
                onChange={(value) => updateCommon('preference', value)}
              />
              <Field id="ai-plan-region" label="Region preference">
                <Select
                  id="ai-plan-region"
                  value={plan.region}
                  onChange={(event) => updateCommon('region', event.target.value)}
                >
                  {regions.map((region) => (
                    <option key={region}>{region}</option>
                  ))}
                </Select>
              </Field>
              <TextField
                id="ai-plan-budget"
                label={budgetLabel}
                inputMode="decimal"
                required
                value={plan.budget}
                placeholder="100.00"
                onChange={(event) => updateCommon('budget', event.target.value)}
                error={
                  error && !validBudget(plan.budget)
                    ? 'Enter a positive USD amount with at most two decimal places.'
                    : undefined
                }
                hint="A planning preference, not a verified spending limit or charge authorization."
              />
            </>
          )}
          {step === review && (
            <>
              <h2 tabIndex={-1} ref={stepHeading}>
                Review your configuration
              </h2>
              <Card className="cloud-plan-review">
                <h3>Infrastructure recommendation</h3>
                <dl className="cloud-plan-summary">
                  <div>
                    <dt>Model</dt>
                    <dd>Selection pending</dd>
                  </div>
                  <div>
                    <dt>Provider and capacity</dt>
                    <dd>Not selected</dd>
                  </div>
                  <div>
                    <dt>Estimated cost</dt>
                    <dd>Quote unavailable</dd>
                  </div>
                  <div>
                    <dt>Authorized charges</dt>
                    <dd>None</dd>
                  </div>
                </dl>
              </Card>
              <Alert
                title={kind === 'train' ? 'Training is not connected' : 'Serving is not connected'}
              >
                Save this temporary configuration plan. No job, endpoint, or resource will be
                created.
              </Alert>
              {saveError && (
                <Alert tone="danger" title="Unable to save plan" announce>
                  Check your current project and configuration.
                </Alert>
              )}
            </>
          )}
          <div className="cloud-plan-actions">
            {step > 0 ? (
              <Button type="button" variant="secondary" onClick={() => move(step - 1)}>
                Back
              </Button>
            ) : (
              <Link className={buttonClass('secondary')} href={back}>
                Cancel
              </Link>
            )}
            <Button type="submit" disabled={saved}>
              {step === review
                ? 'Save ' + (kind === 'train' ? 'training' : 'serving') + ' plan'
                : step === review - 1
                  ? 'Review configuration'
                  : 'Continue'}
            </Button>
          </div>
        </form>
        <Card className="cloud-plan-sidebar">
          <h2>Your plan</h2>
          <dl className="cloud-plan-summary">
            <div>
              <dt>Project</dt>
              <dd>{project?.name ?? 'Not selected'}</dd>
            </div>
            <div>
              <dt>Environment</dt>
              <dd>{env}</dd>
            </div>
            <div>
              <dt>Name</dt>
              <dd>{plan.name.trim() || 'Not set'}</dd>
            </div>
            <div>
              <dt>Model source</dt>
              <dd>{plan.modelSource}</dd>
            </div>
            {plan.kind === 'train' ? (
              <>
                <div>
                  <dt>Data source</dt>
                  <dd>{plan.dataSource}</dd>
                </div>
                <div>
                  <dt>Objective</dt>
                  <dd>{plan.objective}</dd>
                </div>
              </>
            ) : (
              <>
                <div>
                  <dt>Access</dt>
                  <dd>{plan.access}</dd>
                </div>
                <div>
                  <dt>Expected usage</dt>
                  <dd>{plan.traffic}</dd>
                </div>
              </>
            )}
            <div>
              <dt>Preference</dt>
              <dd>{plan.preference}</dd>
            </div>
            <div>
              <dt>Region</dt>
              <dd>{plan.region}</dd>
            </div>
            <div>
              <dt>Maximum budget</dt>
              <dd>{validBudget(plan.budget) ? '$' + plan.budget + ' USD' : 'Not set'}</dd>
            </div>
          </dl>
          <p className="muted-copy">Configuration only. No model or data is connected.</p>
        </Card>
      </div>
    </div>
  );
}
