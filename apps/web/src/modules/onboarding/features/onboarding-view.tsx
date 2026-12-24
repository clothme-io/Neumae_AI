'use client';
import { useReducer, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  Users,
  FlaskConical,
  Cpu,
  Database,
  Code2,
  Layers,
  Building2,
  GraduationCap,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { Alert, Button, Field, Select, TextField, buttonClass } from '@neumae/ui';
import { brand, productName } from '@neumae/brand';
import { onboardingPaths, type OnboardingPath } from '@neumae/contracts';
import { usePreview, onboardingTargets } from '@/modules/tenancy';
import { paths, draftFor, wizardReducer, type WizardState } from '../domain/paths';
const icons = {
  personal: MessageCircle,
  family: Users,
  researcher: FlaskConical,
  engineer: Cpu,
  'data-contributor': Database,
  developer: Code2,
  team: Layers,
  enterprise: Building2,
  academic: GraduationCap,
};
const stepLabels = ['Choose experience', 'Configure workspace', 'Review'];
export function OnboardingView({ initialPath }: { initialPath?: OnboardingPath }) {
  const initial: WizardState = initialPath
    ? { step: 'configure', draft: draftFor(initialPath) }
    : { step: 'choose', draft: null };
  const [wizard, send] = useReducer(wizardReducer, initial);
  const { state, dispatch } = usePreview();
  const [error, setError] = useState('');
  const step = wizard.step === 'choose' ? 0 : wizard.step === 'configure' ? 1 : 2;
  const draft = wizard.draft;
  if (!state.identityId)
    return (
      <div className="onboard-narrow">
        <h1>Start your preview</h1>
        <p className="lead">Choose a fictional identity to continue onboarding.</p>
        <Link className={buttonClass()} href="/sign-in">
          Sign in to demo
        </Link>
      </div>
    );
  function next() {
    if (
      wizard.step === 'configure' &&
      (wizard.draft.workspaceName.trim().length < 2 || wizard.draft.workspaceName.length > 64)
    ) {
      setError('Enter a fictional workspace name with 2–64 characters.');
      return;
    }
    setError('');
    send({ type: 'next' });
  }
  function finish() {
    if (wizard.step !== 'review') return;
    const result = dispatch({
      type: 'complete-onboarding',
      draft: wizard.draft,
      id: crypto.randomUUID(),
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.state.active) send({ type: 'finish', workspaceId: result.state.active.workspaceId });
  }
  if (wizard.step === 'complete')
    return (
      <div className="onboard-narrow onboard-complete">
        <div className="completion-icon">
          <CheckCircle2 size={36} />
        </div>
        <h1>Welcome to {productName(onboardingTargets[wizard.draft.path].product)}</h1>
        <p className="lead">
          Your fictional workspace is ready. No account, model or infrastructure has been created
          outside this preview.
        </p>
        {['researcher', 'engineer', 'data-contributor'].includes(wizard.draft.path) && (
          <Alert title="Contributor interest recorded locally">
            Continue to the Founding Contributor application. Creating a workspace does not grant
            programme membership.
            <Link className="text-link" href={'/contribute/apply?track=' + wizard.draft.path}>
              {' '}
              Start contributor application
            </Link>
          </Alert>
        )}
        <Link className={buttonClass('primary', 'lg')} href={'/workspaces/' + wizard.workspaceId}>
          Open workspace
          <ArrowRight size={16} />
        </Link>
        <Link className="text-link" href="/workspaces">
          View all workspaces
        </Link>
      </div>
    );
  return (
    <div className={wizard.step === 'choose' ? 'onboard-wide' : 'onboard-narrow'}>
      <ol className="onboard-steps" aria-label="Onboarding progress">
        {stepLabels.map((label, i) => (
          <li
            key={label}
            className={i <= step ? 'step-current' : ''}
            aria-current={i === step ? 'step' : undefined}
          >
            <span>{i < step ? <Check size={13} /> : i + 1}</span>
            <span>{label}</span>
          </li>
        ))}
      </ol>
      {wizard.step === 'choose' ? (
        <>
          <div className="onboard-heading">
            <h1>How will you use {brand.name}?</h1>
            <p>Choose where you’d like to begin. You can add other experiences later.</p>
          </div>
          <fieldset className="path-grid">
            <legend className="sr-only">Choose your first experience</legend>
            {onboardingPaths.map((path) => {
              const item = paths[path],
                Icon = icons[path];
              return (
                <label
                  className={'path-card ' + (draft?.path === path ? 'path-selected' : '')}
                  key={path}
                >
                  <input
                    type="radio"
                    name="onboarding-path"
                    value={path}
                    checked={draft?.path === path}
                    onChange={() => send({ type: 'select', path })}
                  />
                  <div className="path-icon">
                    <Icon size={22} />
                  </div>
                  <strong>{item.title}</strong>
                  <p>{item.description}</p>
                </label>
              );
            })}
          </fieldset>
        </>
      ) : wizard.step === 'configure' ? (
        <>
          <div className="onboard-heading">
            <h1>Set up your {paths[wizard.draft.path].title.toLowerCase()} experience</h1>
            <p>Use fictional preferences. You can adjust them later.</p>
          </div>
          <form
            id="onboard-config"
            className="onboard-form ui-card"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              next();
            }}
          >
            <TextField
              id="workspace-name"
              label="Workspace name"
              required
              maxLength={64}
              value={wizard.draft.workspaceName}
              onChange={(e) =>
                send({ type: 'edit', draft: { ...wizard.draft, workspaceName: e.target.value } })
              }
              error={error || undefined}
            />
            <Field id="onboard-focus" label={paths[wizard.draft.path].focusLabel}>
              <Select
                id="onboard-focus"
                value={wizard.draft.focus}
                onChange={(e) =>
                  send({ type: 'edit', draft: { ...wizard.draft, focus: e.target.value } })
                }
              >
                {paths[wizard.draft.path].options.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </Select>
            </Field>
            <Field id="onboard-preference" label={paths[wizard.draft.path].preferenceLabel}>
              <Select
                id="onboard-preference"
                value={wizard.draft.preference}
                onChange={(e) =>
                  send({ type: 'edit', draft: { ...wizard.draft, preference: e.target.value } })
                }
              >
                {paths[wizard.draft.path].preferenceOptions.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </Select>
            </Field>
            {['team', 'enterprise', 'academic'].includes(wizard.draft.path) && (
              <Link className="text-link" href="/accept-invitation">
                Already invited? Join a workspace instead.
              </Link>
            )}
          </form>
        </>
      ) : (
        <>
          <div className="onboard-heading">
            <h1>Review your setup</h1>
            <p>Confirm the synthetic workspace before continuing.</p>
          </div>
          <dl className="review-list ui-card">
            <div>
              <dt>Experience</dt>
              <dd>{paths[wizard.draft.path].title}</dd>
            </div>
            <div>
              <dt>Product</dt>
              <dd>{productName(onboardingTargets[wizard.draft.path].product)}</dd>
            </div>
            <div>
              <dt>Workspace</dt>
              <dd>{wizard.draft.workspaceName}</dd>
            </div>
            <div>
              <dt>Focus</dt>
              <dd>{wizard.draft.focus}</dd>
            </div>
            <div>
              <dt>Preference</dt>
              <dd>{wizard.draft.preference}</dd>
            </div>
          </dl>
          <Alert title="Your workspace is independent" icon={<ShieldCheck size={20} />}>
            This demo uses a local fixture. Production tenancy and access controls require Rust
            enforcement.
          </Alert>
          {error && <Alert tone="danger" title={error} announce />}
        </>
      )}
      <div className="onboard-actions">
        {wizard.step === 'choose' ? (
          <Link className={buttonClass('ghost')} href="/workspaces">
            <ArrowLeft size={16} /> Workspaces
          </Link>
        ) : (
          <Button
            variant="secondary"
            onClick={() => {
              setError('');
              send({ type: 'back' });
            }}
          >
            <ArrowLeft size={16} /> Back
          </Button>
        )}
        {wizard.step === 'review' ? (
          <Button key="review" size="lg" onClick={finish}>
            Create demo workspace <ArrowRight size={16} />
          </Button>
        ) : wizard.step === 'configure' ? (
          <Button key="configure" type="submit" form="onboard-config" size="lg">
            Continue <ArrowRight size={16} />
          </Button>
        ) : (
          <Button
            key="choose"
            size="lg"
            disabled={!draft}
            onClick={(event) => {
              event.preventDefault();
              next();
            }}
          >
            Continue <ArrowRight size={16} />
          </Button>
        )}
      </div>
    </div>
  );
}
