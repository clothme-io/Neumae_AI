'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowUpRight, FlaskConical, Search, UsersRound, Plus } from 'lucide-react';
import { Card, EmptyState, Field, Input, Select, buttonClass } from '@neumae/ui';
import { productName } from '@neumae/brand';
import { researchCategories, type ResearchDraft, type ResearchSummary } from '@neumae/contracts';
import {
  admitted,
  disciplineNames,
  ownerAllowsVisibility,
  visibilityNames,
} from '../../domain/research';
import { useResearch } from './context';
import {
  BackToProjects,
  Choice,
  DisciplineFields,
  disciplines,
  FeedbackNotice,
  FormCard,
  idFor,
  ProjectBadges,
  projectPath,
  ResearchNav,
  ResearchNotice,
  researchPath,
  Text,
  useFeedback,
  value,
} from './shared';
export function ResearchDirectory({ mine = false }: { mine?: boolean }) {
  const { directory, mine: projects, actor, request } = useResearch();
  const [query, setQuery] = useState(''),
    [category, setCategory] = useState('All'),
    [discipline, setDiscipline] = useState('All'),
    [baseline, setBaseline] = useState('All'),
    [status, setStatus] = useState('All');
  const source = mine ? projects : directory.filter((p) => p.visibility !== 'private');
  const filtered = source.filter(
    (p) =>
      (p.name + ' ' + p.description).toLowerCase().includes(query.toLowerCase().trim()) &&
      (category === 'All' || p.category === category) &&
      (discipline === 'All' || p.disciplines.some((d) => d === discipline)) &&
      (baseline === 'All' || p.baseline.capability === baseline) &&
      (status === 'All' ||
        (status === 'Needs contributors' && p.status === 'active' && p.disciplines.length > 0) ||
        status.toLowerCase() === p.status),
  );
  return (
    <div className="page-stack research-page">
      <ResearchNav />
      <div className="page-heading">
        <div>
          <p className="eyebrow">{productName('labs')} · Research</p>
          <h1>{mine ? 'My research projects' : 'Research projects'}</h1>
          <p className="lead">
            {mine
              ? 'Projects you can access in this workspace, and pending membership requests or invitations.'
              : 'Find a research question, share your expertise and build independently reviewable evidence together.'}
          </p>
        </div>
        {admitted(actor) && actor.canCreate && (
          <Link className={buttonClass()} href={researchPath + '/new'}>
            <Plus size={17} /> Create project
          </Link>
        )}
      </div>
      <ResearchNotice />
      {mine && !admitted(actor) ? (
        <EmptyState
          title="Accepted contributor access required"
          description="Join the contributor programme to collaborate in research projects."
          action={
            <Link href="/contribute" className={buttonClass()}>
              Contributor programme
            </Link>
          }
        />
      ) : (
        <>
          <Card className="research-filter">
            <Field id="research-search" label="Search projects">
              <div className="research-search">
                <Search size={18} aria-hidden="true" />
                <Input
                  id="research-search"
                  placeholder="Search title or description"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </Field>
            <Field id="research-category" label="Category">
              <Select
                id="research-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {['All', ...researchCategories].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field id="research-discipline" label="Discipline">
              <Select
                id="research-discipline"
                value={discipline}
                onChange={(e) => setDiscipline(e.target.value)}
              >
                <option value="All">All disciplines</option>
                {Object.entries(disciplineNames).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="research-baseline" label="Model family">
              <Select
                id="research-baseline"
                value={baseline}
                onChange={(e) => setBaseline(e.target.value)}
              >
                {['All', 'Text', 'Code', 'Multimodal'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field id="research-status" label="Status">
              <Select
                id="research-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {['All', 'Active', 'Needs contributors', 'Archived'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
          </Card>
          <p className="muted-copy" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? 'project' : 'projects'}
          </p>
          {filtered.length ? (
            <div className="contributor-grid two">
              {filtered.map((p) => (
                <ProjectCard key={p.id} p={p} invitation={request(p.id)?.kind === 'invitation'} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No matching projects"
              description={
                mine
                  ? 'Switch to an eligible workspace or discover another research project.'
                  : 'Try another search or filter.'
              }
              action={
                <Link href={researchPath} className={buttonClass('secondary')}>
                  Discover projects
                </Link>
              }
            />
          )}
        </>
      )}
    </div>
  );
}
function ProjectCard({ p, invitation }: { p: ResearchSummary; invitation: boolean }) {
  return (
    <Card className="research-project-card">
      <div className="research-card-top">
        <div className="research-icon">
          <FlaskConical size={22} />
        </div>
        <ProjectBadges p={p} />
      </div>
      <h2>
        <Link className="research-title-link" href={projectPath(p.id)}>
          {p.name} <ArrowUpRight size={17} />
        </Link>
      </h2>
      <p>{p.description}</p>
      <div className="research-card-meta">
        <span>
          Baseline: {p.baseline.label} · v{p.baseline.version}
        </span>
        <span>
          <UsersRound size={16} /> {p.disciplines.map((d) => disciplineNames[d]).join(' · ')}
        </span>
        {invitation && <strong>Invitation pending</strong>}
      </div>
      <Link className={buttonClass('secondary')} href={projectPath(p.id)}>
        View project
      </Link>
    </Card>
  );
}
export function NewResearchProject() {
  const { actor, models, dispatch } = useResearch();
  const router = useRouter();
  const { feedback, report } = useFeedback();
  if (!admitted(actor) || !actor.canCreate || !actor.owner || !actor.active)
    return (
      <div className="page-stack">
        <ResearchNav />
        <h1>Create research project</h1>
        <ResearchNotice />
        <EmptyState
          title="Eligible workspace required"
          description="An accepted contributor must own or administer an eligible personal, Labs or enterprise workspace. Switch workspaces to continue."
          action={<BackToProjects />}
        />
      </div>
    );
  const scope = actor.active;
  const options = Object.entries(visibilityNames)
    .filter(([v]) => ownerAllowsVisibility(actor.owner!, v as ResearchDraft['visibility']))
    .map(([v, l]) => ({ value: v, label: l }));
  function submit(data: FormData) {
    const draft: ResearchDraft = {
      name: value(data, 'name'),
      description: value(data, 'description'),
      objectives: value(data, 'objectives'),
      hypothesis: value(data, 'hypothesis'),
      evaluation: value(data, 'evaluation'),
      category: value(data, 'category') as ResearchDraft['category'],
      visibility: value(data, 'visibility') as ResearchDraft['visibility'],
      baselineId: value(data, 'baseline'),
      disciplines: disciplines(data),
    };
    const result = dispatch({ type: 'create', id: idFor(), scope, draft });
    if (report(result) && result.ok && result.projectId) router.push(projectPath(result.projectId));
    return result.ok;
  }
  return (
    <div className="page-stack research-page">
      <ResearchNav />
      <div>
        <h1>Create research project</h1>
        <p className="lead">
          Define the question, collaborators and ownership before starting experiments.
        </p>
      </div>
      <ResearchNotice />
      <Card>
        <p className="muted-copy">Owning workspace</p>
        <h2>{actor.owner.label}</h2>
        <p>
          Changing your active workspace changes project ownership. Institutional and organization
          projects are private-only.
        </p>
      </Card>
      <FormCard title="Project definition" submit="Create preview project" onSubmit={submit}>
        <Text name="name" label="Project name" max={80} />
        <Text name="description" label="Discovery summary (public-safe)" long max={350} />
        <div className="contributor-grid two">
          <Choice
            name="category"
            label="Research category"
            options={researchCategories.map((c) => ({ value: c, label: c }))}
          />
          <Choice
            name="visibility"
            label="Visibility"
            options={options}
            initial={options[options.length - 1].value}
          />
        </div>
        <Choice
          name="baseline"
          label="Pinned baseline model"
          options={models.map((m) => ({ value: m.id, label: m.label + ' · v' + m.version }))}
        />
        <Text name="objectives" label="Objectives" long />
        <Text name="hypothesis" label="Hypothesis" long />
        <Text name="evaluation" label="Evaluation criteria" long />
        <DisciplineFields initial={actor.profile?.disciplines} />
        <FeedbackNotice feedback={feedback} />
      </FormCard>
    </div>
  );
}
