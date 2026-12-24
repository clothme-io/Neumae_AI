'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Database, Plus, Search, ArrowUpRight, FilePlus2, Upload, UsersRound } from 'lucide-react';
import { Card, EmptyState, Field, Input, Select, buttonClass, Checkbox, Badge } from '@neumae/ui';
import { productName } from '@neumae/brand';
import {
  datasetCategories,
  datasetKinds,
  type DatasetDraft,
  type DatasetSummary,
} from '@neumae/contracts';
import {
  Choice,
  Text,
  FormCard,
  idFor,
  value,
  useFeedback,
  FeedbackNotice,
} from '@/components/preview-form';
import {
  admitted,
  eligibleVisibilities,
  visibilityLabels,
  versionLabel,
  useLabels,
} from '../domain/dataset';
import { useDatasets } from './context';
import {
  basePath,
  datasetPath,
  DatasetNav,
  DatasetNotice,
  DatasetBadges,
  DatasetDenied,
  Uses,
  readUses,
  option,
  Status,
} from './shared';
export function DatasetDirectory({ mode = 'all' }: { mode?: 'all' | 'mine' | 'opportunities' }) {
  const { directory, mine, actor, detail } = useDatasets();
  const [query, setQuery] = useState(''),
    [category, setCategory] = useState('All'),
    [language, setLanguage] = useState('All'),
    [kind, setKind] = useState('All'),
    [status, setStatus] = useState('All');
  const source =
    mode === 'mine'
      ? mine
      : mode === 'opportunities'
        ? directory.filter((d) => d.open && detail(d.id)?.canContribute)
        : directory;
  const filtered = source.filter(
    (d) =>
      (d.name + ' ' + d.description).toLowerCase().includes(query.trim().toLowerCase()) &&
      (category === 'All' || d.category === category) &&
      (language === 'All' || d.language === language) &&
      (kind === 'All' || d.kind === kind) &&
      (status === 'All' || d.status === status),
  );
  const title =
    mode === 'mine'
      ? 'My datasets'
      : mode === 'opportunities'
        ? 'Contribution opportunities'
        : 'Datasets';
  return (
    <div className="page-stack research-page">
      <DatasetNav />
      <div className="page-heading">
        <div>
          <p className="eyebrow">{productName('labs')} · Data</p>
          <h1>{title}</h1>
          <p className="lead">
            {mode === 'opportunities'
              ? 'Find a subject where your knowledge can help. No programming required.'
              : mode === 'mine'
                ? 'Manage your scoped datasets and contribution memberships.'
                : 'Discover fictional datasets for research, evaluation and knowledge contribution.'}
          </p>
        </div>
        {admitted(actor) && actor.canCreate && (
          <Link className={buttonClass()} href={basePath + '/new'}>
            <Plus size={16} /> Create dataset
          </Link>
        )}
      </div>
      <DatasetNotice />
      {mode !== 'all' && !admitted(actor) ? (
        <DatasetDenied />
      ) : (
        <>
          <Card className="research-filter">
            <Field id="ds-search" label="Search datasets">
              <div className="research-search">
                <Search size={18} aria-hidden="true" />
                <Input
                  id="ds-search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search title or description"
                />
              </div>
            </Field>
            {[
              {
                id: 'ds-category',
                label: 'Category',
                v: category,
                set: setCategory,
                opts: datasetCategories,
              },
              {
                id: 'ds-language',
                label: 'Language',
                v: language,
                set: setLanguage,
                opts: [...new Set(source.map((d) => d.language))],
              },
              { id: 'ds-kind', label: 'Dataset type', v: kind, set: setKind, opts: datasetKinds },
              {
                id: 'ds-status',
                label: 'Status',
                v: status,
                set: setStatus,
                opts: ['Draft', 'Published', 'Archived', 'Withdrawn'],
              },
            ].map((f) => (
              <Field id={f.id} label={f.label} key={f.id}>
                <Select id={f.id} value={f.v} onChange={(e) => f.set(e.target.value)}>
                  {['All', ...f.opts].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </Select>
              </Field>
            ))}
          </Card>
          <p className="muted-copy" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? 'dataset' : 'datasets'}
          </p>
          {filtered.length ? (
            <div className="contributor-grid two">
              {filtered.map((d) => (
                <DatasetCard key={d.id} d={d} contribute={mode === 'opportunities'} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No matching datasets"
              description="Try another filter or switch to an eligible workspace."
              action={
                <Link className={buttonClass('secondary')} href={basePath}>
                  Explore datasets
                </Link>
              }
            />
          )}
        </>
      )}
    </div>
  );
}
function DatasetCard({ d, contribute }: { d: DatasetSummary; contribute: boolean }) {
  return (
    <Card className="research-project-card">
      <div className="research-card-top">
        <div className="research-icon">
          <Database size={22} />
        </div>
        <DatasetBadges d={d} />
      </div>
      <h2>
        <Link className="research-title-link" href={datasetPath(d.id)}>
          {d.name}
          <ArrowUpRight size={16} />
        </Link>
      </h2>
      <p>{d.description}</p>
      <p className="muted-copy">
        {d.category} · {d.language} · {d.kind}
      </p>
      <div className="research-inline">
        <Badge>{d.recordCount} published records</Badge>
        <Badge>{d.versionNumber ? versionLabel(d.versionNumber) : 'No version yet'}</Badge>
        {d.permittedUses.map((u) => (
          <Badge key={u}>{useLabels[u]}</Badge>
        ))}
      </div>
      <Link
        className={buttonClass('secondary')}
        href={datasetPath(d.id) + (contribute ? '/studio' : '')}
      >
        {contribute ? 'Contribute knowledge' : 'View dataset'}
      </Link>
    </Card>
  );
}
export function NewDataset() {
  const { actor, projects, dispatch } = useDatasets();
  const router = useRouter();
  const { report, feedback } = useFeedback();
  const [visibility, setVisibility] = useState<DatasetDraft['visibility']>('private');
  if (!actor.owner || !actor.active || !actor.canCreate || !admitted(actor))
    return (
      <div className="page-stack">
        <DatasetNav />
        <h1>Create dataset</h1>
        <DatasetNotice />
        <DatasetDenied />
      </div>
    );
  const owner = actor.owner,
    scope = actor.active,
    allowed = eligibleVisibilities(owner),
    chosen = allowed.some((v) => v === visibility) ? visibility : allowed[0];
  const eligibleProjects = projects.filter(
    (p) =>
      p.active && p.owner.tenantId === owner.tenantId && p.owner.workspaceId === owner.workspaceId,
  );
  function submit(data: FormData) {
    const draft: DatasetDraft = {
      name: value(data, 'name'),
      description: value(data, 'description'),
      category: value(data, 'category') as DatasetDraft['category'],
      language: value(data, 'language'),
      kind: value(data, 'kind') as DatasetDraft['kind'],
      visibility: chosen,
      projectId: chosen === 'project' ? value(data, 'project') : '',
      permittedUses: readUses(data),
      open: data.get('open') === 'yes' && ['public', 'community', 'project'].includes(chosen),
    };
    const result = dispatch({ type: 'create', scope, id: idFor(), draft });
    if (report(result) && result.ok && result.datasetId)
      router.push(
        datasetPath(result.datasetId) +
          (value(data, 'method') === 'import' ? '/import' : '/studio'),
      );
    return result.ok;
  }
  return (
    <div className="page-stack research-page">
      <DatasetNav />
      <div>
        <h1>Create dataset</h1>
        <p className="lead">
          Define a structured dataset, then create or import fictional examples.
        </p>
      </div>
      <DatasetNotice />
      <Card className="research-form-card">
        <p className="muted-copy">Owning workspace</p>
        <h2>{owner.label}</h2>
        <p>
          Ownership is fixed at creation. Institutional and organization datasets are private-only
          in this preview.
        </p>
      </Card>
      <FormCard title="Dataset definition" submit="Create preview dataset" onSubmit={submit}>
        <Text name="name" label="Dataset name" max={100} />
        <Text name="description" label="Discovery summary (public-safe)" long max={500} />
        <div className="contributor-grid two">
          <Choice
            name="category"
            label="Subject category"
            options={datasetCategories.map(option)}
          />
          <Text name="language" label="Language" initial="English" max={80} />
        </div>
        <Choice name="kind" label="Dataset type" options={datasetKinds.map(option)} />
        <Uses initial={['evaluation']} />
        <Field id="dataset-visibility" label="Visibility">
          <Select
            id="dataset-visibility"
            value={chosen}
            onChange={(e) => setVisibility(e.target.value as DatasetDraft['visibility'])}
          >
            {allowed.map((v) => (
              <option value={v} key={v}>
                {visibilityLabels[v]}
              </option>
            ))}
          </Select>
        </Field>
        {chosen === 'project' && (
          <Choice
            name="project"
            label="Owning research project"
            options={[
              { value: '', label: 'Choose an eligible project' },
              ...eligibleProjects.map((p) => ({ value: p.scope.projectId, label: p.name })),
            ]}
          />
        )}
        {['public', 'community', 'project'].includes(chosen) && (
          <label className="contributor-checkbox">
            <Checkbox name="open" value="yes" defaultChecked />
            Accept contributions from eligible community members
          </label>
        )}
        <fieldset className="research-fieldset">
          <legend>Contribution method</legend>
          <div className="dataset-methods">
            {[
              {
                v: 'studio',
                title: 'Create examples',
                description: 'Write knowledge directly in the browser.',
                Icon: FilePlus2,
              },
              {
                v: 'import',
                title: 'Import sample data',
                description: 'Preview bounded CSV, JSON or JSONL.',
                Icon: Upload,
              },
            ].map(({ v, title, description, Icon }) => (
              <label className="dataset-method" key={v}>
                <input type="radio" name="method" value={v} defaultChecked={v === 'studio'} />
                <Icon size={22} aria-hidden="true" />
                <span>
                  <strong>{title}</strong>
                  <span className="muted-copy">{description}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="contributor-checkbox">
          <Checkbox required />I will use fictional information only.
        </label>
        <FeedbackNotice feedback={feedback} />
      </FormCard>
      <Card className="research-form-card">
        <UsersRound size={22} />
        <h2>Contribute to an existing dataset instead</h2>
        <p>Discover projects requesting expertise, review and examples.</p>
        <Link className={buttonClass('secondary')} href={basePath + '/opportunities'}>
          Explore contribution opportunities
        </Link>
      </Card>
    </div>
  );
}
export function ContributionDirectory({ review = false }: { review?: boolean }) {
  const { actor, contributions, reviews, directory, detail } = useDatasets();
  const [status, setStatus] = useState('All');
  const source = review ? reviews : contributions,
    filtered = source.filter((c) => status === 'All' || c.status === status);
  return (
    <div className="page-stack research-page">
      <DatasetNav />
      <h1>{review ? 'Dataset review queue' : 'My contributions'}</h1>
      <p className="lead">
        {review
          ? 'Assess only contributions explicitly assigned to you. Programme reviewer status alone is not a dataset grant.'
          : 'Track your examples, independent decisions and attribution. Accepted work is not an automatic reward.'}
      </p>
      <DatasetNotice />
      {!admitted(actor) ? (
        <DatasetDenied />
      ) : (
        <>
          <div className="contributor-grid three">
            {(review
              ? [
                  ['Assigned', source.length],
                  ['Awaiting your decision', source.length],
                  ['Paid awards', 'Not connected'],
                ]
              : [
                  [
                    'Submitted or in review',
                    source.filter((c) => ['Submitted', 'Independent review'].includes(c.status))
                      .length,
                  ],
                  ['Approved', source.filter((c) => c.status === 'Approved').length],
                  ['Published in versions', source.filter((c) => !!c.includedIn).length],
                ]
            ).map(([label, n]) => (
              <Card className="research-metric" key={label}>
                <p>{label}</p>
                <strong>{n}</strong>
              </Card>
            ))}
          </div>
          {!review && (
            <Field id="contrib-filter" label="Contribution status">
              <Select
                id="contrib-filter"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {['All', ...new Set(source.map((c) => c.status))].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </Field>
          )}
          {filtered.length ? (
            <div className="contributor-grid two">
              {filtered.map((c) => (
                <Card key={c.id} className="research-form-card">
                  <div className="research-inline">
                    <Status status={c.status} />
                    <Badge>{c.operation}</Badge>
                  </div>
                  <h2>{directory.find((d) => d.id === c.datasetId)?.name ?? 'Dataset'}</h2>
                  <p className="research-body">{c.example.input}</p>
                  {review && <p className="muted-copy">Submitted by {c.authorName}</p>}
                  {c.includedIn && (
                    <div>
                      <p className="muted-copy">
                        Included in{' '}
                        {versionLabel(
                          detail(c.datasetId)?.versions.find((v) => v.id === c.includedIn)
                            ?.number ?? 1,
                        )}
                      </p>
                      {detail(c.datasetId)
                        ?.usage.filter((u) => u.contributionIds.includes(c.id))
                        .map((u) => (
                          <p key={u.projectId + u.experimentId}>
                            <Link
                              className="text-link"
                              href={
                                '/labs/research/' + u.projectId + '/experiments/' + u.experimentId
                              }
                            >
                              {u.projectName} · {versionLabel(u.versionNumber)} (
                              {u.usable ? 'referenced' : 'historical'})
                            </Link>
                          </p>
                        ))}
                    </div>
                  )}
                  <Link
                    className={buttonClass('secondary')}
                    href={datasetPath(c.datasetId) + (review ? '/quality' : '/studio')}
                  >
                    {review ? 'Open assigned review' : 'View contribution'}
                  </Link>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              title={review ? 'No assigned reviews' : 'No matching contributions'}
              description={
                review
                  ? 'Independent review assignments appear here.'
                  : 'Find an open dataset and submit a fictional example.'
              }
              action={
                <Link className={buttonClass('secondary')} href={basePath + '/opportunities'}>
                  Contribution opportunities
                </Link>
              }
            />
          )}
        </>
      )}
    </div>
  );
}
