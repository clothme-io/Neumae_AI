'use client';
import { useState } from 'react';
import { Alert, Button, Card, Field, Select, TextField } from '@neumae/ui';
import { templates } from '../domain/templates';
import { MarkupControl } from './markup-control';
import { minimumMarkupPercent } from '../domain/transparent-pricing';
import {
  reviewRequirements,
  submissionLicenses,
  validSubmission,
  type SubmissionDraft,
} from '../domain/template-submission';
export function TemplateSubmission() {
  const [form, setForm] = useState<SubmissionDraft>({
    title: '',
    description: '',
    baseTemplate: templates[0].id,
    license: submissionLicenses[0],
    reviewNotes: '',
    defaultMarkup: minimumMarkupPercent,
    maintenanceScope: '',
  });
  const [saved, setSaved] = useState<SubmissionDraft>();
  function change<K extends keyof SubmissionDraft>(key: K, value: SubmissionDraft[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setSaved(undefined);
  }
  return (
    <div className="cloud-plan-grid">
      <Card className="cloud-service-detail">
        <h2>Contributor template draft</h2>
        <Alert title="Publishing not connected">
          Prepare a local proposal based on a built-in recipe. No code, credentials, public listing,
          payment or real review request is uploaded.
        </Alert>
        <TextField
          id="submission-name"
          label="Template title"
          value={form.title}
          maxLength={80}
          onChange={(e) => change('title', e.target.value)}
        />
        <TextField
          id="submission-description"
          label="What does this template do?"
          maxLength={600}
          value={form.description}
          onChange={(e) => change('description', e.target.value)}
        />
        <Field id="submission-base" label="Base recipe">
          <Select
            id="submission-base"
            value={form.baseTemplate}
            onChange={(e) => change('baseTemplate', e.target.value)}
          >
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="submission-license" label="Proposed license">
          <Select
            id="submission-license"
            value={form.license}
            onChange={(e) => change('license', e.target.value)}
          >
            {submissionLicenses.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </Select>
        </Field>
        <MarkupControl
          id="submission-markup"
          label="Proposed default markup (%)"
          hint="Customers may lower this to 10% or increase it. Higher defaults require a maintenance or orchestration scope for independent review."
          value={form.defaultMarkup}
          onChange={(value) => change('defaultMarkup', value)}
        />
        <TextField
          id="submission-maintenance"
          label="Update and maintenance coverage"
          hint="Describe security patches, compatibility updates, orchestration and any exclusions. This is a proposal, not an active service."
          maxLength={600}
          value={form.maintenanceScope}
          onChange={(e) => change('maintenanceScope', e.target.value)}
        />
        <TextField
          id="submission-notes"
          label="Review notes (optional)"
          maxLength={600}
          value={form.reviewNotes}
          onChange={(e) => change('reviewNotes', e.target.value)}
        />
        <Button disabled={!validSubmission(form)} onClick={() => setSaved({ ...form })}>
          Save submission draft
        </Button>
        {saved && (
          <p role="status">Local submission draft saved. It has not been submitted or published.</p>
        )}
      </Card>
      <Card className="cloud-service-detail">
        <h2>Review requirements</h2>
        <p>
          Contributor recipes require independent approval before they can appear in the
          marketplace.
        </p>
        <ul className="cloud-ops-list">
          {reviewRequirements.map((r) => (
            <li key={r}>
              <strong>{r}</strong>
              <span>Not assessed</span>
            </li>
          ))}
        </ul>
        {saved && (
          <>
            <h3>Draft preview: {saved.title}</h3>
            <p>{saved.description}</p>
            <p>License: {saved.license}</p>
            <p>Proposed default markup: {saved.defaultMarkup}% · customer minimum 10%</p>
            <p>Proposed coverage: {saved.maintenanceScope || 'Not specified'}</p>
            <p>Base recipe: {templates.find((t) => t.id === saved.baseTemplate)?.title}</p>
          </>
        )}
      </Card>
    </div>
  );
}
