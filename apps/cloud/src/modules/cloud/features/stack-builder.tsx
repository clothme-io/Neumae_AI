'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Alert, Button, Card, Checkbox, Field, Select, TextField } from '@neumae/ui';
import { regions, providers } from '../domain/goals';
import { currency } from '../domain/cost-planner';
import { projectHref } from '../domain/projects';
import { operationsHref } from '../domain/observability';
import {
  buildStackBlueprint,
  findStackRecipe,
  initialStackPreferences,
  optionalComponents,
  reliabilityOptions,
  stackPricePreview,
  stackRecipes,
  stackTopology,
  toggleStackComponent,
  trafficOptions,
  type StackPreferences,
  type StackRecipeId,
} from '../domain/stack-builder';
import type { OperationsSelection } from './operations-scope';
import { useCloudProjects } from './project-preview';
import { MarkupControl } from './markup-control';
import { StackTopology } from './stack-topology';

export function StackBuilder({ selection }: { selection: OperationsSelection }) {
  const project = selection.projects.find((p) => p.id === selection.projectId);
  const router = useRouter();
  const { saveStack } = useCloudProjects();
  const [prefs, setPrefs] = useState(() =>
    initialStackPreferences('full-backend', project?.budget ?? ''),
  );
  const [providerCost, setProviderCost] = useState('');
  const [review, setReview] = useState(false);
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const recipe = findStackRecipe(prefs.recipeId)!;
  const blueprint = buildStackBlueprint(prefs);
  const nodes = stackTopology(prefs);
  const price = stackPricePreview(providerCost, prefs.markupPreference, prefs.monthlyBudget);
  const canReview = !!blueprint && (!providerCost || !!price);
  function change<K extends keyof StackPreferences>(key: K, value: StackPreferences[K]) {
    setPrefs((current) => ({ ...current, [key]: value }));
    if (['region', 'provider', 'traffic', 'reliability', 'optional'].includes(key))
      setProviderCost('');
    setReview(false);
    setError(false);
  }
  function selectRecipe(id: StackRecipeId) {
    const next = findStackRecipe(id);
    if (!next || id === prefs.recipeId) return;
    setPrefs((current) => ({ ...current, recipeId: id, markupPreference: next.defaultMarkup }));
    setProviderCost('');
    setReview(false);
    setError(false);
  }
  function save() {
    if (!project || project.example || !canReview || !review || saved) return;
    if (saveStack(project.id, selection.environment, prefs)) {
      setSaved(true);
      router.push(projectHref(project.id, selection.environment));
    } else setError(true);
  }
  return (
    <div className="page-stack">
      <div className="cloud-project-grid">
        {stackRecipes.map((r) => (
          <Card key={r.id} className="cloud-service-detail">
            <h2>{r.title}</h2>
            <p>{r.description}</p>
            <p className="muted-copy">Suggested default markup: {r.defaultMarkup}%</p>
            <Button
              variant="secondary"
              aria-pressed={r.id === prefs.recipeId}
              onClick={() => selectRecipe(r.id)}
            >
              Choose {r.title}
            </Button>
          </Card>
        ))}
      </div>
      <div className="cloud-plan-grid">
        <Card className="cloud-service-detail">
          <h2>Configure your stack</h2>
          <TextField
            id="stack-name"
            label="Stack name"
            value={prefs.name}
            maxLength={80}
            onChange={(e) => change('name', e.target.value)}
            placeholder="My backend"
          />
          <Field id="stack-traffic" label="Expected traffic">
            <Select
              id="stack-traffic"
              value={prefs.traffic}
              onChange={(e) => change('traffic', e.target.value as StackPreferences['traffic'])}
            >
              {trafficOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </Select>
          </Field>
          <Field id="stack-reliability" label="Reliability preference">
            <Select
              id="stack-reliability"
              value={prefs.reliability}
              onChange={(e) =>
                change('reliability', e.target.value as StackPreferences['reliability'])
              }
            >
              {reliabilityOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </Select>
          </Field>
          <Field id="stack-region" label="Region preference">
            <Select
              id="stack-region"
              value={prefs.region}
              onChange={(e) => change('region', e.target.value)}
            >
              {regions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </Select>
          </Field>
          <Field id="stack-provider" label="Provider preference">
            <Select
              id="stack-provider"
              value={prefs.provider}
              onChange={(e) => change('provider', e.target.value)}
            >
              {providers.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </Select>
          </Field>
          <Link href={operationsHref('marketplace', project?.id, selection.environment)}>
            Compare providers in the marketplace
          </Link>
          <TextField
            id="stack-budget"
            label="Monthly stack budget preference (USD)"
            inputMode="decimal"
            value={prefs.monthlyBudget}
            onChange={(e) => change('monthlyBudget', e.target.value)}
          />
          <fieldset className="cloud-stack-options">
            <legend>Optional services</legend>
            {optionalComponents.map((c) => (
              <label className="cloud-stack-option" key={c.id}>
                <Checkbox
                  checked={prefs.optional.includes(c.id)}
                  onChange={() => change('optional', toggleStackComponent(prefs.optional, c.id))}
                />
                {c.name}
              </label>
            ))}
            <p className="muted-copy">
              A background worker needs a message queue. Core networking, compute, API, database and
              ingress stay included.
            </p>
          </fieldset>
          <MarkupControl
            id="stack-markup"
            value={prefs.markupPreference}
            onChange={(value) => change('markupPreference', value)}
            hint={`Template default: ${recipe.defaultMarkup}%. Choose 10% or more. Maintenance coverage is proposed, not an active service.`}
          />
          <p>Update coverage: {recipe.maintenanceScope}</p>
          <TextField
            id="stack-provider-cost"
            label="Estimated total monthly provider cost (USD, your input)"
            value={providerCost}
            inputMode="decimal"
            hint="Optional. Enter the complete comparable provider cost, including all selected components. No price is fetched or saved."
            onChange={(e) => {
              setProviderCost(e.target.value);
              setReview(false);
            }}
          />
          {providerCost && !price && (
            <p role="status">Enter a valid provider cost, budget and markup.</p>
          )}
          {price && (
            <>
              <dl className="cloud-plan-summary">
                <div>
                  <dt>Provider cost (your input)</dt>
                  <dd>{currency(price.providerCents)}</dd>
                </div>
                <div>
                  <dt>Neumae fee ({prefs.markupPreference}%)</dt>
                  <dd>{currency(price.feeCents)}</dd>
                </div>
                <div>
                  <dt>Subtotal before other charges</dt>
                  <dd>{currency(price.totalCents)}</dd>
                </div>
              </dl>
              <p role="status">
                {price.fitsBudget
                  ? 'Illustrative subtotal within budget preference.'
                  : 'Illustrative subtotal exceeds budget preference.'}
              </p>
            </>
          )}
        </Card>
        <Card className="cloud-service-detail">
          <h2>Stack preview</h2>
          <p>
            {nodes.length} proposed components · {selection.environment}
          </p>
          <p className="muted-copy">Dependencies reflect the blueprint, not live connections.</p>
          <StackTopology nodes={nodes} />
          <Alert title="Quote and deployment unavailable">
            Provider compatibility, capacity, scaling, recovery, maintenance and final charges
            require backend review. No resources will be created.
          </Alert>
          {!project || project.example ? (
            <p>Choose a non-example project to save this blueprint.</p>
          ) : null}
          {review ? (
            <div className="cloud-service-detail">
              <h3>Review blueprint</h3>
              <dl className="cloud-plan-summary">
                <div>
                  <dt>Name</dt>
                  <dd>{prefs.name}</dd>
                </div>
                <div>
                  <dt>Provider preference</dt>
                  <dd>{prefs.provider}</dd>
                </div>
                <div>
                  <dt>Region</dt>
                  <dd>{prefs.region}</dd>
                </div>
                <div>
                  <dt>Traffic</dt>
                  <dd>{prefs.traffic}</dd>
                </div>
                <div>
                  <dt>Reliability</dt>
                  <dd>{prefs.reliability}</dd>
                </div>
                <div>
                  <dt>Monthly budget preference</dt>
                  <dd>{prefs.monthlyBudget} USD</dd>
                </div>
                <div>
                  <dt>Selected markup</dt>
                  <dd>{prefs.markupPreference}%</dd>
                </div>
              </dl>
              {price && !price.fitsBudget && (
                <p>
                  Budget warning: this estimate exceeds your preference. Saving does not authorize
                  spending.
                </p>
              )}
              {error && <p role="alert">Unable to save. Check your project and preferences.</p>}
              <Button disabled={!canReview || !project || project.example || saved} onClick={save}>
                Save stack blueprint
              </Button>
              <Button variant="secondary" onClick={() => setReview(false)}>
                Edit configuration
              </Button>
            </div>
          ) : (
            <Button disabled={!canReview} onClick={() => setReview(true)}>
              Review stack blueprint
            </Button>
          )}
        </Card>
      </div>
    </div>
  );
}
