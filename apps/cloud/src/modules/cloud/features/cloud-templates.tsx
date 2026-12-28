'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Alert, Button, Card, Field, Select, TextField, Badge } from '@neumae/ui';
import {
  OperationsScope,
  type OperationsContext,
  type OperationsSelection,
} from './operations-scope';
import { useCloudProjects } from './project-preview';
import {
  buildTemplatePlans,
  filterTemplates,
  findTemplate,
  hasTraining,
  templateCategories,
  type TemplateCategory,
  type TemplateDefinition,
  type TemplatePreferences,
} from '../domain/templates';
import { regions } from '../domain/goals';
import { projectHref } from '../domain/projects';
import { TemplateSubmission } from './template-submission';
import { StackBuilder } from './stack-builder';
import { MarkupControl } from './markup-control';
import { transparentPrice } from '../domain/transparent-pricing';

export function CloudTemplates(context: OperationsContext) {
  return (
    <OperationsScope name="templates" context={context}>
      {(selection) => (
        <Templates key={selection.projectId + ':' + selection.environment} selection={selection} />
      )}
    </OperationsScope>
  );
}
function Templates({ selection }: { selection: OperationsSelection }) {
  const [mode, setMode] = useState<'browse' | 'contribute' | 'stack'>('browse');
  const [category, setCategory] = useState<TemplateCategory>('All');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState('');
  const template = findTemplate(selected);
  return (
    <div className="page-stack">
      <Alert title="Reusable configuration plans">
        Save all component plans in one action. Nothing is deployed or charged. Contributor
        publishing is not connected.
      </Alert>
      <div className="cloud-project-tabs" role="group" aria-label="Template workspace">
        <Button
          variant={mode === 'browse' ? 'secondary' : 'ghost'}
          aria-pressed={mode === 'browse'}
          onClick={() => setMode('browse')}
        >
          Browse templates
        </Button>
        <Button
          variant={mode === 'contribute' ? 'secondary' : 'ghost'}
          aria-pressed={mode === 'contribute'}
          onClick={() => setMode('contribute')}
        >
          Contribute a template
        </Button>
        <Button
          variant={mode === 'stack' ? 'secondary' : 'ghost'}
          aria-pressed={mode === 'stack'}
          onClick={() => setMode('stack')}
        >
          Build a full stack
        </Button>
      </div>
      {mode === 'stack' ? (
        <StackBuilder selection={selection} />
      ) : mode === 'contribute' ? (
        <TemplateSubmission />
      ) : (
        <>
          <div className="cloud-ai-filters">
            <Field id="template-category" label="Category">
              <Select
                id="template-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TemplateCategory)}
              >
                {templateCategories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <TextField
              id="template-search"
              label="Search templates"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find a template"
            />
          </div>
          <div className="cloud-project-grid">
            {filterTemplates(category, search).map((t) => (
              <Card className="cloud-service-detail" key={t.id}>
                <Badge>{t.category}</Badge>
                <h2>{t.title}</h2>
                <p>{t.description}</p>
                <p className="muted-copy">{t.nodes.map((n) => n.name).join(' · ')}</p>
                <p>Default markup: {t.defaultMarkup}% · minimum 10%</p>
                <Button
                  variant="secondary"
                  aria-pressed={selected === t.id}
                  onClick={() => setSelected(t.id)}
                >
                  Configure {t.title}
                </Button>
              </Card>
            ))}
          </div>
          {!filterTemplates(category, search).length && <p>No matching templates.</p>}
          {template && <TemplateForm key={template.id} template={template} selection={selection} />}
        </>
      )}
    </div>
  );
}
function TemplateForm({
  template,
  selection,
}: {
  template: TemplateDefinition;
  selection: OperationsSelection;
}) {
  const router = useRouter();
  const { saveTemplate } = useCloudProjects();
  const project = selection.projects.find((p) => p.id === selection.projectId);
  const [prefs, setPrefs] = useState<TemplatePreferences>({
    name: '',
    region: regions[0],
    monthlyBudget: project?.budget ?? '',
    trainingBudget: '',
    markupPreference: template.defaultMarkup,
  });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(false);
  const plans = buildTemplatePlans(template, prefs);
  const priceExample = transparentPrice(10000, prefs.markupPreference ?? template.defaultMarkup);
  function change<K extends keyof TemplatePreferences>(key: K, value: TemplatePreferences[K]) {
    setPrefs((current) => ({ ...current, [key]: value }));
    setError(false);
  }
  function save() {
    if (!project || project.example || !plans || saved) return;
    if (saveTemplate(project.id, selection.environment, template.id, prefs)) {
      setSaved(true);
      router.push(projectHref(project.id, selection.environment));
    } else setError(true);
  }
  return (
    <div className="cloud-plan-grid">
      <Card className="cloud-service-detail">
        <h2>Configure {template.title}</h2>
        <p className="muted-copy">Built-in recipe · {template.version}</p>
        <TextField
          id="template-name"
          label="Template instance name"
          maxLength={50}
          value={prefs.name}
          onChange={(e) => change('name', e.target.value)}
          placeholder="My project"
        />
        <Field id="template-region" label="Region preference">
          <Select
            id="template-region"
            value={prefs.region}
            onChange={(e) => change('region', e.target.value)}
          >
            {regions.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        </Field>
        <TextField
          id="template-budget"
          label="Monthly budget preference (USD)"
          inputMode="decimal"
          value={prefs.monthlyBudget}
          onChange={(e) => change('monthlyBudget', e.target.value)}
        />
        {hasTraining(template) && (
          <TextField
            id="template-job"
            label="Training job budget preference (USD)"
            inputMode="decimal"
            value={prefs.trainingBudget}
            onChange={(e) => change('trainingBudget', e.target.value)}
          />
        )}
        <MarkupControl
          id="template-markup"
          value={prefs.markupPreference ?? template.defaultMarkup}
          onChange={(value) => change('markupPreference', value)}
          hint={`Template default: ${template.defaultMarkup}%. You may lower it to 10% or increase it. No quote or maintenance service is active.`}
        />
        <p>Update coverage: {template.maintenanceScope}</p>
        {priceExample && (
          <div>
            <p className="muted-copy">
              Illustration only · hypothetical monthly provider cost (USD)
            </p>
            <dl className="cloud-plan-summary">
              <div>
                <dt>Provider cost</dt>
                <dd>$100.00</dd>
              </div>
              <div>
                <dt>Neumae fee</dt>
                <dd>${(priceExample.feeCents / 100).toFixed(2)}</dd>
              </div>
              <div>
                <dt>Subtotal before other charges</dt>
                <dd>${(priceExample.totalCents / 100).toFixed(2)}</dd>
              </div>
            </dl>
          </div>
        )}
        <p className="muted-copy">
          The monthly preference is split evenly across monthly components, to the cent. Training
          job budgets remain separate. These are not prices.
        </p>
      </Card>
      <Card className="cloud-service-detail">
        <h2>Review component plans</h2>
        <p>Quote unavailable · {selection.environment}</p>
        {plans && (
          <p>
            Selected Neumae markup: {prefs.markupPreference ?? template.defaultMarkup}% on provider
            costs. Budget preferences are not quotes.
          </p>
        )}
        {template.nodes.map((n) => (
          <div key={n.key}>
            <h3>{n.name}</h3>
            <p className="muted-copy">
              {n.dependencies.length
                ? 'Depends on ' +
                  n.dependencies
                    .map((key) => template.nodes.find((item) => item.key === key)?.name)
                    .join(', ')
                : 'No template dependencies'}
            </p>
            {plans && (
              <p>
                USD {plans.find((item) => item.node.key === n.key)?.plan.budget} per{' '}
                {plans.find((item) => item.node.key === n.key)?.budgetUnit} (budget preference)
              </p>
            )}
          </div>
        ))}
        <p>
          Review each service configuration before any future deployment. No credentials, runtime or
          purchase are created.
        </p>
        {(!project || project.example) && (
          <p>
            Choose a non-example project or <Link href="/cloud/projects">create a project</Link> to
            save.
          </p>
        )}
        {error && (
          <p role="alert">Unable to save the template plans. Check your project and preferences.</p>
        )}
        <Button disabled={!project || project.example || !plans || saved} onClick={save}>
          Save template plans
        </Button>
      </Card>
    </div>
  );
}
