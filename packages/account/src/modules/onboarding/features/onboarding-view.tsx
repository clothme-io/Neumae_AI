'use client';
import { useReducer, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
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
import { type OnboardingPath } from '@neumae/contracts';
import { surfacePaths } from '../../../surface';
import { usePreview, onboardingTargets, accountHome, useConnectedAccount } from '../../tenancy';
import { paths, draftFor, wizardReducer, type WizardState } from '../domain/paths';
const icons = {
  'community-member': Users,
  'evaluation-contributor': ShieldCheck,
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
const groups: readonly { title: string; paths: readonly OnboardingPath[] }[] = [
  { title: 'Individuals and families', paths: ['personal', 'family'] },
  {
    title: 'Research and contributions',
    paths: [
      'community-member',
      'researcher',
      'engineer',
      'data-contributor',
      'evaluation-contributor',
    ],
  },
  { title: 'Developers and teams', paths: ['developer', 'team'] },
  { title: 'Institutions', paths: ['enterprise', 'academic'] },
];
export function OnboardingView({ initialPath }: { initialPath?: OnboardingPath }) {
  const router = useRouter();
  const initial: WizardState = initialPath
    ? { step: 'configure', draft: draftFor(initialPath) }
    : { step: 'choose', draft: null };
  const [wizard, send] = useReducer(wizardReducer, initial);
  const { state, dispatch, surface } = usePreview();
  const [error, setError] = useState('');
  const connected = useConnectedAccount();
  const live = !!connected?.enabled;
  const [busy, setBusy] = useState(false);
  const step = wizard.step === 'choose' ? 0 : wizard.step === 'configure' ? 1 : 2;
  const draft = wizard.draft;
  if (live && connected?.state.status === 'loading')
    return <p role="status">Loading your account…</p>;
  if (live && connected?.state.status === 'error')
    return (
      <Alert title="Account service unavailable">
        <Button onClick={() => void connected.refresh()}>Try again</Button>
      </Alert>
    );
  if (live ? !connected?.state.account : !state.identityId)
    return (
      <div className="onboard-narrow">
        <h1>Log in to continue</h1>
        <p className="lead">Create an account or log in to set up your workspace.</p>
        <Link className={buttonClass()} href="/sign-in">
          Log in
        </Link>
      </div>
    );
  function next() {
    if (
      wizard.step === 'configure' &&
      (wizard.draft.workspaceName.trim().length < 2 || wizard.draft.workspaceName.length > 64)
    ) {
      setError(
        live
          ? 'Enter a workspace name with 2–64 characters.'
          : 'Enter a fictional workspace name with 2–64 characters.',
      );
      return;
    }
    setError('');
    send({ type: 'next' });
  }
  async function finish() {
    if (wizard.step !== 'review') return;
    if (live && connected) {
      setBusy(true);
      setError('');
      try {
        const result = await connected.repository.complete({
          path: wizard.draft.path,
          workspace_name: wizard.draft.workspaceName,
          focus: wizard.draft.focus,
          preference: wizard.draft.preference,
        });
        await connected.refresh();
        router.replace('/workspaces/' + result.workspace_id);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unable to create workspace');
      } finally {
        setBusy(false);
      }
      return;
    }
    const result = dispatch({
      type: 'complete-onboarding',
      draft: wizard.draft,
      id: crypto.randomUUID(),
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.state.active) {
      send({ type: 'finish', workspaceId: result.state.active.workspaceId });
      router.replace(accountHome(result.state));
    }
  }
  if (wizard.step === 'complete')
    return (
      <div className="onboard-narrow">
        <p role="status">Opening your account…</p>
        <Link className={buttonClass()} href={accountHome(state)}>
          Continue to account
        </Link>
      </div>
    );
  return (
    <div
      className={
        wizard.step === 'choose'
          ? 'onboard-wide entry-onboarding'
          : 'onboard-narrow entry-onboarding'
      }
    >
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
            <p>
              Choose your starting point. You can add more experiences within this application
              later.
            </p>
          </div>
          <fieldset className="path-grid path-groups">
            <legend className="sr-only">Choose your first experience</legend>
            {groups
              .filter((group) => group.paths.some((path) => surfacePaths[surface].includes(path)))
              .map((group) => (
                <div className="path-group" key={group.title}>
                  <h2>{group.title}</h2>
                  <div className="path-group-options">
                    {surfacePaths[surface]
                      .filter((path) => group.paths.includes(path))
                      .map((path) => {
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
                              <Icon size={21} />
                            </div>
                            <div className="path-card-copy">
                              <strong>{item.title}</strong>
                              <p>{item.description}</p>
                            </div>
                          </label>
                        );
                      })}
                  </div>
                </div>
              ))}
          </fieldset>
        </>
      ) : wizard.step === 'configure' ? (
        <>
          <div className="onboard-heading">
            <h1>Set up your {paths[wizard.draft.path].title.toLowerCase()} experience</h1>
            <p>
              Configure your {productName(onboardingTargets[wizard.draft.path].product)} workspace
              {live ? 'using your preferences.' : 'using fictional preferences.'}
            </p>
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
            <p>Confirm your workspace and start exploring.</p>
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
            {live
              ? 'Your account and workspace are created separately. This does not grant access to model training or contributor privileges.'
              : 'This preview is local to your browser. Production tenancy and access controls require Rust enforcement.'}
          </Alert>
          {error && <Alert tone="danger" title={error} announce />}
        </>
      )}
      <div className="onboard-actions">
        {wizard.step === 'choose' ? (
          <Link className={buttonClass('ghost')} href={state.active ? '/workspaces' : '/'}>
            <ArrowLeft size={16} /> {state.active ? 'Workspaces' : 'Home'}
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
          <Button key="review" size="lg" onClick={() => void finish()} disabled={busy}>
            {busy ? 'Creating workspace…' : 'Create workspace'} <ArrowRight size={16} />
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
