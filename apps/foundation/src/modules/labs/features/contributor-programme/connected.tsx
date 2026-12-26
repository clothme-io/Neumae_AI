'use client';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Alert, Button, Card, Field, Select, Textarea, TextField } from '@neumae/ui';
import type {
  ProgrammeAction,
  ProgrammeApplicationInput,
  ProgrammeApplicantView,
  ProgrammeState,
  ProgrammeProfile,
  ProgrammeReviewView,
  ProgrammePublicProfile,
} from '@neumae/contracts';
import type { ConnectedContributorRepository } from '../../application/ports/connected-contributor-repository';
import { useConnectedAccount } from '@neumae/account/tenancy';

const disciplines = ['researcher', 'engineer', 'data-contributor'] as const;
const disciplineLabels = {
  researcher: 'Researcher',
  engineer: 'Engineer',
  'data-contributor': 'Data & knowledge contributor',
};
const groups = ['research', 'engineering', 'data-knowledge', 'evaluation-safety'] as const;
const levels = {
  '1': 'Contributor',
  '2': 'Verified Contributor',
  '3': 'Active Contributor',
  '4': 'Neumae Researcher',
  '5': 'Neumae Fellow',
} as const;
type Task = (f: () => Promise<unknown>) => void;
function value(data: FormData, key: string) {
  return String(data.get(key) ?? '');
}
function submit(
  e: FormEvent<HTMLFormElement>,
  task: Task,
  f: (data: FormData) => Promise<unknown>,
) {
  e.preventDefault();
  const data = new FormData(e.currentTarget);
  task(() => f(data));
}
function Reason({
  children,
  run,
  action,
  busy,
}: {
  children: ReactNode;
  run: (input: ProgrammeAction) => void;
  action: ProgrammeAction['action'];
  busy: boolean;
}) {
  const reasonId = useId();
  return (
    <form
      className="onboard-form"
      onSubmit={(e) => {
        e.preventDefault();
        run({ action, message: value(new FormData(e.currentTarget), 'message') });
      }}
    >
      <Field id={reasonId} label="Reason or response">
        <Textarea
          id={reasonId}
          name="message"
          maxLength={600}
          required={!['claim', 'recuse', 'withdraw'].includes(action)}
          minLength={['claim', 'recuse', 'withdraw'].includes(action) ? 0 : 3}
        />
      </Field>
      <Button disabled={busy} type="submit" variant="secondary">
        {children}
      </Button>
    </form>
  );
}
function ApplicationForm({
  repo,
  task,
  busy,
}: {
  repo: ConnectedContributorRepository;
  task: Task;
  busy: boolean;
}) {
  const [chosen, setChosen] = useState<ProgrammeApplicationInput['disciplines']>([]);
  const id = useRef<string | null>(null);
  return (
    <Card>
      <h2>Apply to contribute</h2>
      <p>
        Choose your area of expertise. Data and knowledge contributors can participate without
        engineering or research experience.
      </p>
      <form
        className="onboard-form"
        onSubmit={(e) =>
          submit(e, task, async (data) => {
            id.current ??= crypto.randomUUID();
            await repo.submit({
              id: id.current,
              disciplines: chosen,
              primary: value(data, 'primary') as ProgrammeApplicationInput['primary'],
              expertise: value(data, 'expertise'),
              background: value(data, 'background'),
              evidence: value(data, 'evidence'),
              interests: value(data, 'interests'),
              availability: value(data, 'availability'),
              collaboration: value(data, 'collaboration'),
              acknowledged: data.has('acknowledged'),
              public_profile: data.has('public_profile'),
            });
          })
        }
      >
        <fieldset>
          <legend>Contribution disciplines</legend>
          {disciplines.map((d) => (
            <label key={d} style={{ display: 'block' }}>
              <input
                type="checkbox"
                checked={chosen.includes(d)}
                onChange={(e) =>
                  setChosen((old) => (e.target.checked ? [...old, d] : old.filter((i) => i !== d)))
                }
              />{' '}
              {disciplineLabels[d]}
            </label>
          ))}
        </fieldset>
        <Field id="programme-primary" label="Primary discipline">
          <Select
            id="programme-primary"
            name="primary"
            required
            key={chosen.join(',')}
            disabled={!chosen.length}
          >
            {chosen.map((d) => (
              <option key={d} value={d}>
                {disciplineLabels[d]}
              </option>
            ))}
          </Select>
        </Field>
        {(
          [
            ['expertise', 'Areas of expertise'],
            ['background', 'Experience and background'],
            ['evidence', 'Supporting links or evidence (optional)'],
            ['interests', 'What would you like to contribute?'],
          ] as const
        ).map(([key, label]) => (
          <Field id={'programme-' + key} label={label} key={key}>
            <Textarea
              id={'programme-' + key}
              name={key}
              required={key !== 'evidence'}
              minLength={key === 'evidence' ? 0 : 3}
              maxLength={600}
            />
          </Field>
        ))}
        <TextField
          id="programme-availability"
          name="availability"
          label="Availability"
          required
          minLength={3}
          maxLength={100}
        />
        <TextField
          id="programme-collaboration"
          name="collaboration"
          label="Preferred collaboration"
          required
          minLength={3}
          maxLength={100}
        />
        <label>
          <input type="checkbox" name="acknowledged" required /> I understand that admission is
          reviewed and does not guarantee compute, research access or compensation.
        </label>
        <label>
          <input type="checkbox" name="public_profile" /> Publish my contributor profile if admitted
          (optional; can be changed later).
        </label>
        <Button type="submit" disabled={busy || !chosen.length}>
          Submit application
        </Button>
      </form>
    </Card>
  );
}
function Applicant({
  record,
  repo,
  task,
  busy,
}: {
  record: ProgrammeApplicantView;
  repo: ConnectedContributorRepository;
  task: Task;
  busy: boolean;
}) {
  const a = record.application;
  const run = (input: ProgrammeAction) => task(() => repo.applicantAction(a.id, input));
  return (
    <Card>
      <h2>Your application</h2>
      <p role="status">
        Status: {a.status === 'recommended' ? 'Awaiting decision' : a.status.replaceAll('-', ' ')}
      </p>
      <p>{a.disciplines.map((d) => disciplineLabels[d]).join(', ')}</p>
      {record.events.map((e, i) => (
        <p key={i}>
          <strong>{e.action.replaceAll('-', ' ')}</strong> · {e.message}
        </p>
      ))}
      {a.status === 'information-requested' && (
        <Reason action="respond" run={run} busy={busy}>
          Send response
        </Reason>
      )}
      {a.status === 'rejected' && !a.appeal_used && (
        <Reason action="appeal" run={run} busy={busy}>
          Submit appeal
        </Reason>
      )}
      {[
        'submitted',
        'under-review',
        'information-requested',
        'recommended',
        'appeal-requested',
      ].includes(a.status) && (
        <details>
          <summary>Withdraw application</summary>
          <Reason action="withdraw" run={run} busy={busy}>
            Confirm withdrawal
          </Reason>
        </details>
      )}
    </Card>
  );
}
function Profile({
  profile,
  repo,
  task,
  busy,
}: {
  profile: ProgrammeProfile;
  repo: ConnectedContributorRepository;
  task: Task;
  busy: boolean;
}) {
  return (
    <Card>
      <h2>Your contributor profile</h2>
      <p>
        {levels[profile.level]}
        {profile.maintainer ? ' · Core Maintainer' : ''}
        {profile.founding ? ' · Founding contributor' : ''}
      </p>
      <p>Research authorization: {profile.research_authorized ? 'Granted' : 'Not granted'}</p>
      <form
        className="onboard-form"
        onSubmit={(e) =>
          submit(e, task, (data) =>
            repo.profile({
              biography: value(data, 'biography'),
              expertise: value(data, 'expertise'),
              public_profile: data.has('public_profile'),
              working_groups: groups.filter((g) => data.has(g)),
            }),
          )
        }
      >
        <Field id="profile-biography" label="Biography">
          <Textarea
            id="profile-biography"
            name="biography"
            defaultValue={profile.biography}
            maxLength={600}
          />
        </Field>
        <Field id="profile-expertise" label="Public expertise">
          <Textarea
            id="profile-expertise"
            name="expertise"
            defaultValue={profile.expertise}
            maxLength={600}
          />
        </Field>
        <fieldset>
          <legend>Working group interests</legend>
          {groups.map((g) => (
            <label key={g} style={{ display: 'block' }}>
              <input name={g} type="checkbox" defaultChecked={profile.working_groups.includes(g)} />{' '}
              {g.replaceAll('-', ' ')}
            </label>
          ))}
        </fieldset>
        <label>
          <input name="public_profile" type="checkbox" defaultChecked={profile.public_profile} />{' '}
          Include my profile in the public directory
        </label>
        <Button type="submit" disabled={busy}>
          Save profile
        </Button>
      </form>
    </Card>
  );
}
function Review({
  item,
  state,
  actor,
  repo,
  task,
  busy,
}: {
  item: ProgrammeReviewView;
  state: ProgrammeState;
  actor: string;
  repo: ConnectedContributorRepository;
  task: Task;
  busy: boolean;
}) {
  const a = item.application;
  const actions: ProgrammeAction['action'][] = [];
  if (state.review_roles.includes('reviewer')) {
    if (!item.reviewer_id && ['submitted', 'appeal-requested'].includes(a.status))
      actions.push('claim');
    if (item.reviewer_id === actor) {
      if (a.status === 'under-review')
        actions.push('request-information', 'note', 'recommend-accept', 'recommend-reject');
      if (['under-review', 'information-requested', 'recommended'].includes(a.status))
        actions.push('recuse');
    }
  }
  if (
    state.review_roles.includes('decider') &&
    a.status === 'recommended' &&
    item.reviewer_id !== actor
  )
    actions.push('accept', 'reject');
  return (
    <Card>
      <h3>{a.display_name}</h3>
      <p>
        {a.status.replaceAll('-', ' ')} · {a.disciplines.map((d) => disciplineLabels[d]).join(', ')}
      </p>
      {(
        [
          'expertise',
          'background',
          'evidence',
          'interests',
          'availability',
          'collaboration',
        ] as const
      ).map((k) => (
        <p key={k}>
          <strong>{k}: </strong>
          {a[k]}
        </p>
      ))}
      {item.recommendation && <p>Recommendation: {item.recommendation}</p>}
      {item.events.map((e, i) => (
        <p key={i}>
          {e.action}: {e.message}
        </p>
      ))}
      {actions.map((action) => (
        <details key={action}>
          <summary>{action.replaceAll('-', ' ')}</summary>
          <Reason
            action={action}
            busy={busy}
            run={(input) => task(() => repo.reviewAction(a.id, input))}
          >
            {action.replaceAll('-', ' ')}
          </Reason>
        </details>
      ))}
    </Card>
  );
}
function Designation({
  profile,
  repo,
  task,
  busy,
}: {
  profile: ProgrammeProfile;
  repo: ConnectedContributorRepository;
  task: Task;
  busy: boolean;
}) {
  return (
    <Card>
      <h3>{profile.display_name}</h3>
      <form
        className="onboard-form"
        onSubmit={(e) =>
          submit(e, task, (data) =>
            repo.designation(profile.id, {
              level: value(data, 'level') as ProgrammeProfile['level'],
              maintainer: data.has('maintainer'),
              research_authorized: data.has('research'),
              message: value(data, 'message'),
            }),
          )
        }
      >
        <Field id={profile.id + '-level'} label="Membership level">
          <Select id={profile.id + '-level'} name="level" defaultValue={profile.level}>
            {Object.entries(levels).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        <label>
          <input name="maintainer" type="checkbox" defaultChecked={profile.maintainer} /> Core
          Maintainer
        </label>
        <label>
          <input name="research" type="checkbox" defaultChecked={profile.research_authorized} />{' '}
          Research authorization
        </label>
        <TextField
          id={profile.id + '-reason'}
          name="message"
          label="Decision rationale"
          required
          minLength={3}
          maxLength={600}
        />
        <Button type="submit" disabled={busy}>
          Record designation
        </Button>
      </form>
    </Card>
  );
}
export function ConnectedContributorProgrammeView({
  repo,
}: {
  repo: ConnectedContributorRepository;
}) {
  const account = useConnectedAccount();
  const identity = account?.state.status === 'ready' ? account.state.account.identity.id : '';
  return identity ? <ProgrammeSession key={identity} repo={repo} identity={identity} /> : null;
}
function ProgrammeSession({
  repo,
  identity,
}: {
  repo: ConnectedContributorRepository;
  identity: string;
}) {
  const [data, setData] = useState<{
    state: ProgrammeState;
    reviews: readonly ProgrammeReviewView[];
    members: readonly ProgrammeProfile[];
    directory: readonly ProgrammePublicProfile[];
  } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  async function load() {
    const state = await repo.state();
    const [reviews, members, directory] = await Promise.all([
      state.review_roles.some((r) => r === 'reviewer' || r === 'decider')
        ? repo.review()
        : Promise.resolve([]),
      state.review_roles.includes('programme-admin') ? repo.members() : Promise.resolve([]),
      repo.directory(),
    ]);
    return { state, reviews, members, directory };
  }
  useEffect(() => {
    let current = true;
    void load()
      .then((result) => {
        if (current) setData(result);
      })
      .catch((e) => {
        if (current) setError(e instanceof Error ? e.message : 'Could not load programme.');
      });
    return () => {
      current = false;
    };
    // repository instance and the authenticated identity are the lifecycle boundary.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, identity]);
  const task: Task = (f) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    void (async () => {
      try {
        await f();
        setData(await load());
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Request failed.');
      } finally {
        running.current = false;
        setBusy(false);
      }
    })();
  };
  return (
    <section className="page-stack">
      <div>
        <h1>Contributor programme</h1>
        <p>Help develop intelligence through research, engineering or data and knowledge.</p>
      </div>
      {error && (
        <Alert title="Programme request unavailable">
          {error}{' '}
          <Button variant="secondary" disabled={busy} onClick={() => task(async () => {})}>
            Refresh
          </Button>
        </Alert>
      )}
      {!data && !error && <p role="status">Loading contributor programme…</p>}
      {data && (
        <>
          {data.state.applications.length === 0 ? (
            <ApplicationForm repo={repo} busy={busy} task={task} />
          ) : (
            data.state.applications.map((record) => (
              <Applicant
                key={record.application.id}
                record={record}
                repo={repo}
                task={task}
                busy={busy}
              />
            ))
          )}
          {data.state.profiles.map((p) => (
            <Profile key={p.id} profile={p} repo={repo} task={task} busy={busy} />
          ))}
          {data.state.review_roles.some((r) => r === 'reviewer' || r === 'decider') && (
            <>
              <h2>Admission review</h2>
              {data.reviews.length === 0 && <p>No applications available for your review.</p>}
              {data.reviews.map((item) => (
                <Review
                  key={item.application.id}
                  item={item}
                  state={data.state}
                  actor={identity}
                  repo={repo}
                  busy={busy}
                  task={task}
                />
              ))}
            </>
          )}
          {data.state.review_roles.includes('programme-admin') && (
            <>
              <h2>Membership designations</h2>
              {data.members
                .filter((p) => !data.state.profiles.some((own) => own.id === p.id))
                .map((p) => (
                  <Designation key={p.id} profile={p} repo={repo} busy={busy} task={task} />
                ))}
            </>
          )}
          <Card>
            <h2>Contributor directory</h2>
            {data.directory.length === 0 ? (
              <p>No members have published a profile yet.</p>
            ) : (
              data.directory.map((p) => (
                <div key={p.id}>
                  <strong>{p.display_name}</strong>
                  <p>
                    {levels[p.level]}
                    {p.maintainer ? ' · Core Maintainer' : ''} ·{' '}
                    {p.disciplines.map((d) => disciplineLabels[d]).join(', ')}
                  </p>
                  {p.biography && <p>{p.biography}</p>}
                </div>
              ))
            )}
          </Card>
        </>
      )}
    </section>
  );
}
