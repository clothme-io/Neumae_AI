'use client';
import { useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCloudProjects } from './project-preview';
import { isEnvironment, projectHref, type Environment } from '../domain/projects';
import { ArrowLeft, Check, Info } from 'lucide-react';
import { Alert, Button, Card, Field, Select, TextField, buttonClass } from '@neumae/ui';
import { resolveScope, usePreview, WorkspaceDirectory } from '@neumae/account/tenancy';
import {
  initialDraft,
  preferences,
  providers,
  regions,
  validBudget,
  validDraft,
  type Draft,
  type Goal,
} from '../domain/goals';

const steps = ['Requirements', 'Preferences', 'Review'] as const;

export function CloudCreate({
  goal,
  advancedByDefault,
  projectId,
  environment,
}: {
  goal: Goal;
  advancedByDefault: boolean;
  projectId?: string;
  environment?: string;
}) {
  const { state } = usePreview();
  const { projects, savePlan } = useCloudProjects();
  const project = projects.find((item) => item.id === projectId);
  const selected = resolveScope(state, state.active);
  if (!state.identityId || !selected || selected.workspace.product !== 'cloud')
    return <WorkspaceDirectory product="cloud" />;
  if (projectId && (!project || !environment || !isEnvironment(environment)))
    return (
      <div className="page-stack">
        <h1>Project unavailable</h1>
        <p className="lead">
          Select a project and environment in this workspace before creating a service plan.
        </p>
        <Link className={buttonClass('secondary')} href="/cloud/projects">
          Back to projects
        </Link>
      </div>
    );
  return (
    <CreatePlan
      key={
        state.identityId +
        ':' +
        selected.workspace.id +
        ':' +
        goal.id +
        ':' +
        (projectId ?? '') +
        ':' +
        (environment ?? '')
      }
      goal={goal}
      advancedByDefault={advancedByDefault}
      workspaceName={selected.workspace.name}
      project={
        project && environment && isEnvironment(environment)
          ? { id: project.id, name: project.name, environment }
          : undefined
      }
      savePlan={savePlan}
    />
  );
}

function CreatePlan({
  goal,
  advancedByDefault,
  workspaceName,
  project,
  savePlan,
}: {
  goal: Goal;
  advancedByDefault: boolean;
  workspaceName: string;
  project?: { id: string; name: string; environment: Environment };
  savePlan: ReturnType<typeof useCloudProjects>['savePlan'];
}) {
  const router = useRouter();
  const returnHref = project ? projectHref(project.id, project.environment) : '/cloud';
  const [saved, setSaved] = useState(false);
  const [step, setStep] = useState(0);
  const [advanced, setAdvanced] = useState(advancedByDefault);
  const [draft, setDraft] = useState<Draft>(() => initialDraft(goal));
  const [error, setError] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  function update(key: keyof Draft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
    if (key === 'budget') setError(false);
  }
  function move(next: number) {
    if (next === 2 && !validDraft(goal, draft)) {
      setError(true);
      return;
    }
    setStep(next);
    // Move focus to the updated step heading after React renders the new view.
    requestAnimationFrame(() => heading.current?.focus());
  }

  return (
    <div className="page-stack cloud-create-page">
      <Link className="cloud-back-link" href={returnHref}>
        <ArrowLeft size={16} aria-hidden="true" /> {project ? 'Back to project' : 'Back to Cloud'}
      </Link>
      <div className="page-heading">
        <div>
          <p className="muted-copy">
            {workspaceName}
            {project ? ' / ' + project.name + ' / ' + project.environment : ''}
          </p>
          <h1>{goal.title}</h1>
          <p className="lead">{goal.description}</p>
        </div>
        <Button
          variant="ghost"
          aria-pressed={advanced}
          onClick={() => {
            setAdvanced((value) => !value);
            if (advanced) update('provider', providers[0]);
          }}
        >
          {advanced ? 'Simple mode' : 'Advanced mode'}
        </Button>
      </div>
      <Alert title="Configuration preview">
        No model, data, infrastructure or payment is connected. This plan will not deploy or incur
        charges.
      </Alert>
      <ol className="cloud-plan-steps" aria-label="Creation steps">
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
        <form
          className="cloud-plan-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (step < 2) move(step + 1);
          }}
        >
          {step === 0 && (
            <>
              <h2 tabIndex={-1} ref={heading}>
                {goal.question}
              </h2>
              <fieldset className="cloud-plan-choices">
                <legend className="sr-only">Workload</legend>
                {goal.options.map((option) => (
                  <label className="cloud-plan-option" key={option}>
                    <input
                      type="radio"
                      name="objective"
                      value={option}
                      checked={draft.objective === option}
                      onChange={() => update('objective', option)}
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </fieldset>
              <Field id="cloud-plan-detail" label={goal.detailLabel}>
                <Select
                  id="cloud-plan-detail"
                  value={draft.detail}
                  onChange={(event) => update('detail', event.target.value)}
                >
                  {goal.details.map((detail) => (
                    <option key={detail}>{detail}</option>
                  ))}
                </Select>
              </Field>
            </>
          )}
          {step === 1 && (
            <>
              <h2 tabIndex={-1} ref={heading}>
                {goal.id === 'train' ? 'How would you like to train?' : 'What matters most to you?'}
              </h2>
              <fieldset className="cloud-plan-choices">
                <legend className="sr-only">Performance preference</legend>
                {preferences.map(({ value, description }) => (
                  <label className="cloud-plan-option" key={value}>
                    <input
                      type="radio"
                      name="preference"
                      checked={draft.preference === value}
                      onChange={() => update('preference', value)}
                    />
                    <span>
                      <strong>{value}</strong>
                      <small>{description}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
              <TextField
                id="cloud-plan-budget"
                label={
                  goal.id === 'train'
                    ? 'Maximum training budget (USD)'
                    : 'Maximum monthly budget (USD)'
                }
                inputMode="decimal"
                placeholder="50.00"
                value={draft.budget}
                onChange={(event) => update('budget', event.target.value)}
                error={
                  error ? 'Enter a positive USD amount with at most two decimal places.' : undefined
                }
                hint={
                  'Your preference for ' +
                  goal.unit +
                  '; a real spending limit requires billing integration.'
                }
              />
              <Field id="cloud-plan-region" label="Preferred region">
                <Select
                  id="cloud-plan-region"
                  value={draft.region}
                  onChange={(event) => update('region', event.target.value)}
                >
                  {regions.map((region) => (
                    <option key={region}>{region}</option>
                  ))}
                </Select>
              </Field>
              {advanced && (
                <Field
                  id="cloud-plan-provider"
                  label="Provider preference"
                  hint="Candidate providers only; capacity, eligibility and prices are not verified."
                >
                  <Select
                    id="cloud-plan-provider"
                    value={draft.provider}
                    onChange={(event) => update('provider', event.target.value)}
                    aria-describedby="cloud-plan-provider-hint"
                  >
                    {providers.map((provider) => (
                      <option key={provider}>{provider}</option>
                    ))}
                  </Select>
                </Field>
              )}
            </>
          )}
          {step === 2 && (
            <>
              <h2 tabIndex={-1} ref={heading}>
                Review your configuration
              </h2>
              <Card className="cloud-plan-review">
                <h3>Infrastructure recommendation</h3>
                <p>
                  Neumae will evaluate compatible resources, availability and total cost when the
                  pricing and provider services are connected.
                </p>
                <dl className="cloud-plan-summary">
                  <div>
                    <dt>Provider</dt>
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
              <Alert title="Deployment is not connected" icon={<Info size={18} />}>
                No quote has been issued. Review exact pricing, commitments and spending limits
                before approving any future deployment.
              </Alert>
            </>
          )}
          <div className="cloud-plan-actions">
            {step > 0 ? (
              <Button variant="secondary" type="button" onClick={() => move(step - 1)}>
                Back
              </Button>
            ) : (
              <Link className={buttonClass('secondary')} href={returnHref}>
                Cancel
              </Link>
            )}
            {step < 2 ? (
              <Button type="submit">{step === 1 ? 'Review configuration' : 'Continue'}</Button>
            ) : project ? (
              <Button
                type="button"
                disabled={saved}
                onClick={() => {
                  if (savePlan(project.id, goal.id, project.environment, draft)) {
                    setSaved(true);
                    router.push(returnHref);
                  }
                }}
              >
                Save service plan
              </Button>
            ) : (
              <Link className={buttonClass()} href={returnHref}>
                Return to Cloud
              </Link>
            )}
          </div>
        </form>
        <Card className="cloud-plan-sidebar">
          <h2>Your plan</h2>
          <dl className="cloud-plan-summary">
            <div>
              <dt>Service</dt>
              <dd>{goal.title}</dd>
            </div>
            <div>
              <dt>Workload</dt>
              <dd>{draft.objective}</dd>
            </div>
            <div>
              <dt>{goal.detailLabel}</dt>
              <dd>{draft.detail}</dd>
            </div>
            <div>
              <dt>Preference</dt>
              <dd>{draft.preference}</dd>
            </div>
            <div>
              <dt>Region</dt>
              <dd>{draft.region}</dd>
            </div>
            <div>
              <dt>Maximum budget</dt>
              <dd>{validBudget(draft.budget) ? '$' + draft.budget + ' USD' : 'Not set'}</dd>
            </div>
            {draft.provider !== providers[0] && (
              <div>
                <dt>Provider preference</dt>
                <dd>{draft.provider}</dd>
              </div>
            )}
          </dl>
          <p className="muted-copy">
            Configuration only. Not a price estimate or capacity reservation.
          </p>
        </Card>
      </div>
    </div>
  );
}
