'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Field,
  Textarea,
  buttonClass,
} from '@neumae/ui';
import { levels, tracks } from '../../domain/contributors';
import { useContributor } from '../contributor-programme/context';
import { ProgrammeLinks, PreviewNotice, SignInNotice } from '../contributor-programme/shared';
export function ContributorProfile() {
  const { scope, profile, dispatch } = useContributor();
  const [bio, setBio] = useState(profile?.biography ?? '');
  const [visibility, setVisibility] = useState(profile?.publicProfile ?? false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  if (!scope) return <SignInNotice />;
  if (!profile)
    return (
      <EmptyState
        title="Contributor profile unavailable"
        description="Admission to the programme is required before creating a contributor profile."
        action={
          <Link href="/labs/contributors/application" className={buttonClass()}>
            My application
          </Link>
        }
      />
    );
  return (
    <div className="page-stack contributor-page">
      <ProgrammeLinks />
      <div className="page-heading">
        <div>
          <h1>My contributor profile</h1>
          <p className="lead">
            {profile.displayName} · {profile.disciplines.map((d) => tracks[d].label).join(', ')}
          </p>
        </div>
        <Badge tone="success">{levels.find((l) => l.level === profile.level)?.label}</Badge>
      </div>
      <PreviewNotice />
      <div className="contributor-grid two">
        <Card className="contributor-form">
          <h2>Profile details</h2>
          <dl className="contributor-details">
            <div>
              <dt>Expertise</dt>
              <dd>{profile.expertise}</dd>
            </div>
            <div>
              <dt>Membership level</dt>
              <dd>{levels.find((l) => l.level === profile.level)?.label}</dd>
            </div>
            <div>
              <dt>Founding Contributor</dt>
              <dd>{profile.founding ? 'Recognized (fictional)' : 'Not assigned'}</dd>
            </div>
            <div>
              <dt>Core Maintainer</dt>
              <dd>{profile.maintainer ? 'Assigned (fictional)' : 'Not assigned'}</dd>
            </div>
          </dl>
          <form
            className="contributor-form"
            onSubmit={(e) => {
              e.preventDefault();
              const result = dispatch({
                type: 'update-profile',
                biography: bio,
                publicProfile: visibility,
              });
              setFeedback({ ok: result.ok, text: result.ok ? result.message : result.error });
            }}
          >
            <Field id="profile-bio" label="Biography">
              <Textarea
                id="profile-bio"
                value={bio}
                maxLength={600}
                rows={5}
                onChange={(e) => setBio(e.target.value)}
              />
            </Field>
            <label className="contributor-checkbox">
              <Checkbox checked={visibility} onChange={(e) => setVisibility(e.target.checked)} />
              <span>Show this profile publicly (preference preview only)</span>
            </label>
            <Button type="submit">Save profile preferences</Button>
          </form>
          {feedback && (
            <Alert tone={feedback.ok ? 'success' : 'danger'} title={feedback.text} announce />
          )}
        </Card>
        <Card className="contributor-form">
          <h2>Public profile preview</h2>
          <Badge>{profile.publicProfile ? 'Public preference' : 'Private preference'}</Badge>
          <h3>{profile.displayName}</h3>
          <p>{profile.biography}</p>
          <p className="muted-copy">{profile.expertise}</p>
          <h3>Contribution history</h3>
          <p className="muted-copy">
            No verified contributions, publications or project participation have been recorded in
            this example.
          </p>
          <Alert title="Application evidence is excluded">
            This preview shows only profile information, not private application evidence or
            internal review notes. No actual profile is published.
          </Alert>
        </Card>
      </div>
      <Card className="contributor-levels">
        {levels.map((l) => (
          <div key={l.level}>
            <span className="contributor-level-number">{l.level}</span>
            <div>
              <strong>
                {l.label}
                {profile.level === l.level ? ' · Current level' : ''}
              </strong>
              <p>{l.description}</p>
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}
