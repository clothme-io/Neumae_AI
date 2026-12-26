'use client';
import { useReducer, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, Code2, Database, FlaskConical } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Field,
  Select,
  Textarea,
  TextField,
  buttonClass,
} from '@neumae/ui';
import {
  contributorDisciplines,
  type ContributorDiscipline,
  type ContributorDraft,
} from '@neumae/contracts';
import {
  availabilityOptions,
  collaborationOptions,
  newDraft,
  selectDiscipline,
  tracks,
  validateStep,
} from '../../domain/contributors';
import { useContributor } from '../contributor-programme/context';
import { PreviewNotice, SignInNotice } from '../contributor-programme/shared';
const icons = { researcher: FlaskConical, engineer: Code2, 'data-contributor': Database };
const steps = ['Disciplines', 'Profile', 'Evidence', 'Interests', 'Policies', 'Review'] as const;
type Wizard = { step: number; draft: ContributorDraft };
type Event =
  | { type: 'edit'; patch: Partial<ContributorDraft> }
  | { type: 'toggle'; discipline: ContributorDiscipline }
  | { type: 'next' | 'back' };
function reduce(state: Wizard, action: Event): Wizard {
  if (action.type === 'edit') return { ...state, draft: { ...state.draft, ...action.patch } };
  if (action.type === 'toggle')
    return { ...state, draft: selectDiscipline(state.draft, action.discipline) };
  if (
    action.type === 'next' &&
    state.step < steps.length - 1 &&
    !validateStep(state.draft, state.step)
  )
    return { ...state, step: state.step + 1 };
  if (action.type === 'back' && state.step > 0) return { ...state, step: state.step - 1 };
  return state;
}
export function ContributorApplicationWizard({
  initialTrack,
  invited,
}: {
  initialTrack?: ContributorDiscipline;
  invited: boolean;
}) {
  const { scope, applicant, displayName, dispatch } = useContributor();
  const router = useRouter();
  const [wizard, send] = useReducer(reduce, { step: 0, draft: newDraft(initialTrack) });
  const [error, setError] = useState('');
  const { draft, step } = wizard;
  const patch = (value: Partial<ContributorDraft>) => {
    send({ type: 'edit', patch: value });
    setError('');
  };
  if (!scope)
    return (
      <SignInNotice
        href={
          '/sign-in?next=contributor' +
          (initialTrack ? '&track=' + initialTrack : '') +
          (invited ? '&invited=1' : '')
        }
      />
    );
  if (applicant)
    return (
      <div className="onboard-narrow">
        <h1>Your application already exists</h1>
        <p className="lead">Track your current application instead of submitting a duplicate.</p>
        <Link className={buttonClass()} href="/labs/contributors/application">
          View my application
        </Link>
      </div>
    );
  function next() {
    if (step < steps.length - 1) {
      const err = validateStep(draft, step);
      if (err) {
        setError(err);
        return;
      }
      setError('');
      send({ type: 'next' });
      return;
    }
    const result = dispatch({
      type: 'submit',
      id: 'FC-' + crypto.randomUUID().slice(0, 8).toUpperCase(),
      draft,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push('/labs/contributors/application');
  }
  return (
    <section className={step === 0 ? 'onboard-wide labs-application-refined' : 'onboard-narrow'}>
      <div className="contributor-step-label">
        <span>Founding Contributor application</span>
        <span>
          Step {step + 1} of {steps.length}
        </span>
      </div>
      <ol className="contributor-steps" aria-label="Application progress">
        {steps.map((name, i) => (
          <li
            key={name}
            aria-current={i === step ? 'step' : undefined}
            className={i <= step ? 'active' : ''}
          >
            <span>{i < step ? <Check size={13} /> : i + 1}</span>
            <span>{name}</span>
          </li>
        ))}
      </ol>
      <div className="onboard-heading">
        <h1>
          {
            [
              'Choose your contribution areas',
              'Build your contributor profile',
              'Supporting evidence',
              'How would you like to contribute?',
              'Review programme policies',
              'Review your application',
            ][step]
          }
        </h1>
        <p>
          {
            [
              'Choose one or more disciplines. Data-only contributions are welcome.',
              'Tell us about fictional skills and experience. Formal qualifications are optional.',
              'Optional: describe a fictional portfolio, publication or work sample.',
              'Choose interests and a collaboration preference.',
              'Understand the proposed programme and the limits of this preview.',
              'Review the information before submitting your local example.',
            ][step]
          }
        </p>
      </div>
      <PreviewNotice />
      <form
        id="contributor-form"
        className="contributor-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        {step === 0 && (
          <>
            <fieldset className="contributor-grid three">
              <legend className="sr-only">Contribution disciplines</legend>
              {contributorDisciplines.map((d) => {
                const Icon = icons[d];
                return (
                  <label
                    className={
                      'contributor-choice ui-card ' +
                      (draft.disciplines.includes(d) ? 'selected' : '')
                    }
                    key={d}
                  >
                    <Checkbox
                      checked={draft.disciplines.includes(d)}
                      onChange={() => {
                        send({ type: 'toggle', discipline: d });
                        setError('');
                      }}
                    />
                    <Icon size={25} />
                    <strong>{tracks[d].label}</strong>
                    <p>{tracks[d].description}</p>
                    {d === 'data-contributor' && (
                      <span className="labs-no-code">No coding required.</span>
                    )}
                  </label>
                );
              })}
            </fieldset>
            {draft.disciplines.length > 0 && (
              <Field id="primary-track" label="Primary discipline">
                <Select
                  id="primary-track"
                  value={draft.primary}
                  onChange={(e) => patch({ primary: e.target.value as ContributorDiscipline })}
                >
                  {draft.disciplines.map((d) => (
                    <option key={d} value={d}>
                      {tracks[d].label}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <TextField
              id="invitation-code"
              label="Programme invitation code (optional)"
              value={draft.invitationCode}
              maxLength={40}
              onChange={(e) => patch({ invitationCode: e.target.value.toUpperCase() })}
              hint={
                invited
                  ? 'Alex can try the fictional code FOUNDING-DEMO. Invitations do not guarantee acceptance.'
                  : 'No invitation is required. Alex may optionally use FOUNDING-DEMO.'
              }
            />
          </>
        )}
        {step === 1 && (
          <Card className="contributor-form">
            <TextField id="applicant-name" label="Demo display name" readOnly value={displayName} />
            {draft.disciplines.map((d) => (
              <div className="contributor-form" key={d}>
                <Field id={'expertise-' + d} label={tracks[d].focus}>
                  <Select
                    id={'expertise-' + d}
                    value={draft.expertise[d] ?? ''}
                    onChange={(e) =>
                      patch({ expertise: { ...draft.expertise, [d]: e.target.value } })
                    }
                  >
                    {tracks[d].options.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </Select>
                </Field>
                <TextField
                  id={'detail-' + d}
                  label={tracks[d].detailLabel}
                  placeholder={tracks[d].detailExample}
                  maxLength={160}
                  value={draft.trackDetails[d] ?? ''}
                  onChange={(e) =>
                    patch({ trackDetails: { ...draft.trackDetails, [d]: e.target.value } })
                  }
                />
              </div>
            ))}
            <Field
              id="background"
              label="Background and experience"
              required
              hint="Fictional experience, learning, subject knowledge or skills. No degree required."
            >
              <Textarea
                id="background"
                aria-describedby="background-hint"
                required
                rows={5}
                maxLength={600}
                placeholder="Example: I have experience teaching mathematics and reviewing worked examples."
                value={draft.background}
                onChange={(e) => patch({ background: e.target.value })}
              />
            </Field>
          </Card>
        )}
        {step === 2 && (
          <Card className="contributor-form">
            <Field
              id="evidence"
              label="Supporting evidence (optional)"
              hint="Describe a made-up project, publication, repository, annotation example or professional experience. Do not upload files or include private links."
            >
              <Textarea
                id="evidence"
                aria-describedby="evidence-hint"
                rows={6}
                maxLength={600}
                value={draft.evidence}
                onChange={(e) => patch({ evidence: e.target.value })}
                placeholder="Example: A fictional language dataset quality review."
              />
            </Field>
            <p className="muted-copy">
              File upload, portfolio verification and evidence access will require a secure backend.
            </p>
          </Card>
        )}
        {step === 3 && (
          <Card className="contributor-form">
            <Field id="interests" label="Contribution interests" required>
              <Textarea
                id="interests"
                rows={5}
                required
                value={draft.interests}
                maxLength={600}
                onChange={(e) => patch({ interests: e.target.value })}
                placeholder="Example: Create and validate mathematics examples."
              />
            </Field>
            <Field id="availability" label="Availability">
              <Select
                id="availability"
                value={draft.availability}
                onChange={(e) => patch({ availability: e.target.value })}
              >
                {availabilityOptions.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </Select>
            </Field>
            <Field id="collaboration" label="Collaboration preference">
              <Select
                id="collaboration"
                value={draft.collaboration}
                onChange={(e) => patch({ collaboration: e.target.value })}
              >
                {collaborationOptions.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </Select>
            </Field>
          </Card>
        )}
        {step === 4 && (
          <Card className="contributor-form">
            <h2>Programme expectations</h2>
            <ul className="contributor-policy-list">
              <li>
                Contribute only material you have the right to share. Respect licensing, consent and
                data ownership.
              </li>
              <li>
                Participate respectfully, disclose conflicts of interest, and support independent
                review and reproducibility.
              </li>
              <li>
                Membership, compute access, cash awards and Shared Success eligibility are
                separately governed and not guaranteed.
              </li>
              <li>
                Use synthetic information only. This is not an agreement, employment offer or funded
                programme launch.
              </li>
            </ul>
            <label className="contributor-checkbox">
              <Checkbox
                checked={draft.acknowledged}
                onChange={(e) => patch({ acknowledged: e.target.checked })}
              />
              <span>I understand these preview policies.</span>
            </label>
            <label className="contributor-checkbox">
              <Checkbox
                checked={draft.publicProfile}
                onChange={(e) => patch({ publicProfile: e.target.checked })}
              />
              <span>
                Preview a public contributor profile after admission (optional). Application
                evidence remains private in the proposed design.
              </span>
            </label>
          </Card>
        )}
        {step === 5 && (
          <Card className="contributor-form">
            <dl className="contributor-details">
              <div>
                <dt>Demo applicant</dt>
                <dd>{displayName}</dd>
              </div>
              <div>
                <dt>Disciplines</dt>
                <dd>{draft.disciplines.map((d) => tracks[d].label).join(', ')}</dd>
              </div>
              <div>
                <dt>Primary discipline</dt>
                <dd>{tracks[draft.primary].label}</dd>
              </div>
              <div>
                <dt>Expertise</dt>
                <dd>
                  {draft.disciplines
                    .map((d) =>
                      [draft.expertise[d], draft.trackDetails[d]].filter(Boolean).join(' — '),
                    )
                    .join('; ')}
                </dd>
              </div>
              <div>
                <dt>Background</dt>
                <dd>{draft.background}</dd>
              </div>
              <div>
                <dt>Evidence</dt>
                <dd>{draft.evidence || 'Not provided'}</dd>
              </div>
              <div>
                <dt>Interests</dt>
                <dd>{draft.interests}</dd>
              </div>
              <div>
                <dt>Availability</dt>
                <dd>{draft.availability}</dd>
              </div>
              <div>
                <dt>Collaboration</dt>
                <dd>{draft.collaboration}</dd>
              </div>
              <div>
                <dt>Invitation</dt>
                <dd>{draft.invitationCode || 'Open application'}</dd>
              </div>
              <div>
                <dt>Public profile preference</dt>
                <dd>{draft.publicProfile ? 'Public preview' : 'Private'}</dd>
              </div>
            </dl>
          </Card>
        )}
        {error && <Alert tone="danger" title={error} announce />}
        <div className="onboard-actions">
          {step === 0 ? (
            <Link href="/contribute" className={buttonClass('ghost')}>
              <ArrowLeft size={16} /> Programme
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
          <Button key={step === 5 ? 'submit' : 'next'} type="submit">
            {step === 5 ? 'Submit preview application' : 'Continue'} <ArrowRight size={16} />
          </Button>
        </div>
      </form>
    </section>
  );
}
