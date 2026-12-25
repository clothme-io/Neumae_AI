'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  BookOpen,
  FileText,
  GitPullRequest,
  LockKeyhole,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Field,
  Select,
  TextField,
  buttonClass,
} from '@neumae/ui';
import {
  proposalCategories,
  proposalStages,
  scientificChecks,
  type ProposalCategory,
  type ProposalDraft,
  type ProposalRecord,
  type ProposalStage,
  type ProposalVisibility,
  type ScientificCheck,
} from '@neumae/contracts';
import {
  Choice,
  FeedbackNotice,
  FormCard,
  Text,
  useFeedback,
  value,
} from '@/components/preview-form';
import { brand } from '@neumae/brand';
import {
  accessFor,
  canCreateProposal,
  eligibleReviewers,
  evidenceKey,
  evidenceReady,
  nextProposalStages,
  proposalPath,
  proposalStageLabel,
} from '../../domain/proposals';
import { useProposals } from './context';
import { useReleaseCandidates } from '../release-candidates/context';

const coreStages = proposalStages.slice(0, 7);
const fields = [
  ['problem', 'Problem statement'],
  ['solution', 'Proposed solution'],
  ['rationale', 'Technical rationale'],
  ['benefits', 'Expected measurable benefits'],
  ['alternatives', 'Related research and alternatives'],
  ['compatibility', 'Compatibility and migration'],
  ['safety', 'Security, privacy and safety'],
  ['resources', 'Compute and resource requirements'],
  ['methodology', 'Experimentation and evaluation methodology'],
  ['rights', 'Intellectual property and data rights'],
  ['limitations', 'Limitations and failure conditions'],
] as const;
function stageTone(stage: ProposalStage) {
  return stage === 'Technical recommendation'
    ? ('success' as const)
    : stage === 'Changes requested' || stage === 'Deferred'
      ? ('warning' as const)
      : stage === 'Rejected' || stage === 'Withdrawn'
        ? ('neutral' as const)
        : ('info' as const);
}
function PreviewNotice() {
  return (
    <Alert title="Proposal development preview">
      Fictional drafts and review decisions only. Changes are local to this browser session. No
      formal committee appointment, publication, model release, license, compute or compensation is
      authorized.
    </Alert>
  );
}
function ProposalNav({ mode }: { mode?: 'all' | 'mine' | 'review' }) {
  return (
    <nav className="research-tabs" aria-label="Proposal navigation">
      {[
        { id: 'all', href: proposalPath, label: 'All proposals' },
        { id: 'mine', href: proposalPath + '/mine', label: 'My proposals' },
        { id: 'review', href: proposalPath + '/review', label: 'Scientific review' },
      ].map((tab) => (
        <Link
          key={tab.id}
          className={'research-tab' + (mode === tab.id ? ' active' : '')}
          aria-current={mode === tab.id ? 'page' : undefined}
          href={tab.href}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
function Unavailable({ detail = false }: { detail?: boolean }) {
  return (
    <div className="page-stack">
      <h1>{detail ? 'Proposal unavailable' : 'Improvement proposals'}</h1>
      <EmptyState
        title={detail ? 'Proposal access required' : 'Sign in to participate'}
        description={
          detail
            ? 'This proposal is unavailable in the active workspace. Confidential content is not disclosed.'
            : 'Create or sign in to a fictional account to submit an improvement idea. Admission to the research contributor programme is not required for a personal concept.'
        }
        action={
          <Link href={detail ? proposalPath : '/sign-in'} className={buttonClass()}>
            {detail ? 'Back to proposals' : 'Log in'}
          </Link>
        }
      />
    </div>
  );
}
export function ProposalDirectory({ mode = 'all' }: { mode?: 'all' | 'mine' | 'review' }) {
  const { env, records, mine, assigned } = useProposals();
  const [query, setQuery] = useState('');
  const [stage, setStage] = useState('All stages');
  const [category, setCategory] = useState('All categories');
  if (!env.actor.active) return <Unavailable />;
  const source = mode === 'mine' ? mine : mode === 'review' ? assigned : records;
  const matching = source.filter(
    (p) =>
      (stage === 'All stages' || stage === p.stage) &&
      (category === 'All categories' || category === p.draft.category) &&
      (p.id + ' ' + p.draft.title + ' ' + p.authorName + ' ' + p.draft.problem)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const canCreate =
    canCreateProposal(env, '') ||
    env.projects.some(({ project }) => canCreateProposal(env, project.id));
  return (
    <div className="page-stack proposal-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{brand.name} Labs / Improvement proposals</p>
          <h1>
            {mode === 'review'
              ? 'Scientific review'
              : mode === 'mine'
                ? 'My proposals'
                : 'Improvement proposals'}
          </h1>
          <p className="lead">
            {mode === 'review'
              ? 'Review assigned records, check reproducibility and record independent recommendations.'
              : 'Develop community ideas into evidence-backed improvements.'}
          </p>
        </div>
        {canCreate && (
          <Link href={proposalPath + '/new'} className={buttonClass()}>
            <GitPullRequest size={16} aria-hidden="true" /> New proposal
          </Link>
        )}
      </div>
      <PreviewNotice />
      <div className="proposal-metrics">
        <Link href={proposalPath} className="proposal-metric">
          <span>Accessible proposals</span>
          <strong>{records.length}</strong>
        </Link>
        <Link href={proposalPath + '/mine'} className="proposal-metric">
          <span>My proposals</span>
          <strong>{mine.length}</strong>
        </Link>
        <Link href={proposalPath + '/review'} className="proposal-metric">
          <span>Assigned review actions</span>
          <strong>{assigned.length}</strong>
        </Link>
        <div className="proposal-metric">
          <span>Technical recommendations</span>
          <strong>{records.filter((p) => p.stage === 'Technical recommendation').length}</strong>
        </div>
      </div>
      <ProposalNav mode={mode} />
      <div className="proposal-filters">
        <TextField
          id="proposal-search"
          label="Search proposals"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by title, ID or author"
        />
        <Field id="proposal-stage" label="Stage">
          <Select id="proposal-stage" value={stage} onChange={(e) => setStage(e.target.value)}>
            {['All stages', ...proposalStages].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
        <Field id="proposal-category" label="Category">
          <Select
            id="proposal-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {['All categories', ...proposalCategories].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
      </div>
      <Card className="proposal-list">
        {matching.length === 0 ? (
          <EmptyState
            title={source.length ? 'No matching proposals' : 'No proposals here yet'}
            description={
              mode === 'review'
                ? 'Independent review assignments appear here when you are eligible for the active proposal stage.'
                : 'Adjust your filters or create an improvement proposal.'
            }
          />
        ) : (
          matching.map((p) => (
            <Link className="proposal-row" key={p.id} href={proposalPath + '/' + p.id}>
              <div className="proposal-row-icon">
                <FileText size={21} aria-hidden="true" />
              </div>
              <div className="proposal-row-main">
                <div className="research-inline">
                  <span className="proposal-id">{p.id}</span>
                  <Badge>{p.draft.category}</Badge>
                  {p.draft.visibility === 'confidential' && (
                    <Badge tone="warning">
                      <LockKeyhole size={12} aria-hidden="true" /> Confidential
                    </Badge>
                  )}
                </div>
                <h2>{p.draft.title}</h2>
                <p className="muted-copy">{p.draft.problem}</p>
                <small>
                  {p.authorName} · Revision {p.revision} · {p.owner.label}
                </small>
              </div>
              <Badge tone={stageTone(p.stage)}>{proposalStageLabel(p)}</Badge>
            </Link>
          ))
        )}
      </Card>
      <p className="muted-copy">
        Only proposals visible to your active context are shown. Formal publication, technical
        steering decisions and appeals are not connected.
      </p>
    </div>
  );
}

function DraftForm({
  record,
  initialProject = '',
  initialExperiment = '',
  initialDataset = '',
  initialVersion = '',
}: {
  record?: ProposalRecord;
  initialProject?: string;
  initialExperiment?: string;
  initialDataset?: string;
  initialVersion?: string;
}) {
  const { env, dispatch } = useProposals();
  const router = useRouter();
  const { feedback, report } = useFeedback();
  const options = env.projects.filter(({ project }) => canCreateProposal(env, project.id));
  const defaultProject =
    record?.projectId ??
    (options.some(({ project }) => project.id === initialProject)
      ? initialProject
      : canCreateProposal(env, '')
        ? ''
        : (options[0]?.project.id ?? ''));
  const [projectId, setProjectId] = useState(defaultProject);
  const initialKey = record
    ? evidenceKey(record.draft.evidence)
    : initialExperiment
      ? 'experiment:' + initialExperiment
      : initialDataset && initialVersion
        ? 'dataset:' + initialDataset + ':' + initialVersion
        : 'concept';
  const [source, setSource] = useState(initialKey);
  const [category, setCategory] = useState<ProposalCategory>(
    record?.draft.category ??
      (initialExperiment ? 'Research' : initialDataset ? 'Informational' : 'Standards'),
  );
  const [visibility, setVisibility] = useState<ProposalVisibility>(
    record?.draft.visibility ?? 'community',
  );
  const evidence = env.evidence(projectId);
  const selected = evidence.find((e) => evidenceKey(e.reference) === source) ?? evidence[0];
  const forcedPrivate =
    category === 'Security' ||
    options.find(({ project }) => project.id === projectId)?.project.visibility === 'private' ||
    record?.draft.visibility === 'confidential';
  const reviewers = eligibleReviewers(
    env,
    projectId,
    env.actor.identityId ?? '',
    selected.reference,
    record?.recused,
  );
  const [reviewer, setReviewer] = useState(record?.draft.reviewerId ?? '');
  const availableReviewer = reviewers.some((r) => r.id === reviewer) ? reviewer : '';
  if (!env.actor.active || !canCreateProposal(env, projectId))
    return (
      <EmptyState
        title="Choose an eligible workspace"
        description="A personal workspace or active research project with an authoring role is required."
        action={
          <Link className={buttonClass()} href="/workspaces">
            Choose workspace
          </Link>
        }
      />
    );
  return (
    <div className="proposal-draft-layout">
      <FormCard
        title={record ? 'Revise proposal' : 'Proposal details'}
        submit={record ? 'Save revision' : 'Save proposal draft'}
        onSubmit={(d) => {
          const draft: ProposalDraft = {
            title: value(d, 'title'),
            category,
            visibility: forcedPrivate ? 'confidential' : visibility,
            problem: value(d, 'problem'),
            solution: value(d, 'solution'),
            rationale: value(d, 'rationale'),
            benefits: value(d, 'benefits'),
            alternatives: value(d, 'alternatives'),
            compatibility: value(d, 'compatibility'),
            safety: value(d, 'safety'),
            resources: value(d, 'resources'),
            methodology: value(d, 'methodology'),
            rights: value(d, 'rights'),
            limitations: value(d, 'limitations'),
            evidence: selected.reference,
            reviewerId: availableReviewer,
          };
          const scope = env.actor.active!;
          const result = record
            ? dispatch({ type: 'revise', scope, id: record.id, draft })
            : dispatch({
                type: 'create',
                scope,
                id: 'NIP-LOCAL-' + crypto.randomUUID(),
                projectId,
                draft,
              });
          if (report(result) && result.ok && !record) router.push(proposalPath + '/' + result.id);
          return result.ok;
        }}
      >
        {!record && (
          <Field id="proposal-project" label="Research context">
            <Select
              id="proposal-project"
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setSource('concept');
                setReviewer('');
              }}
            >
              {canCreateProposal(env, '') && (
                <option value="">Personal concept / independent proposal</option>
              )}
              {options.map(({ project }) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Text
          name="title"
          label="Proposal title"
          initial={
            record?.draft.title ??
            (initialExperiment && selected.reference.kind === 'experiment'
              ? 'Improve ' + selected.label
              : '')
          }
          max={120}
        />
        <div className="contributor-grid two">
          <Field id="draft-category" label="Proposal category">
            <Select
              id="draft-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ProposalCategory)}
            >
              {proposalCategories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field id="proposal-visibility" label="Review visibility">
            <Select
              id="proposal-visibility"
              value={forcedPrivate ? 'confidential' : visibility}
              disabled={!!forcedPrivate}
              onChange={(e) => setVisibility(e.target.value as ProposalVisibility)}
            >
              <option value="community">Community discussion</option>
              <option value="confidential">Confidential review</option>
            </Select>
          </Field>
        </div>
        <p className="muted-copy">
          {forcedPrivate
            ? 'Confidential review is required for security and private proposals and cannot be widened through revision.'
            : 'Community proposals are visible to eligible project participants or signed-in personal workspaces after submission.'}
        </p>
        <div className="proposal-field-section">
          <h3>Evidence and reviewer</h3>
          <Field id="proposal-evidence" label="Evidence reference">
            <Select
              id="proposal-evidence"
              value={evidenceKey(selected.reference)}
              onChange={(e) => {
                setSource(e.target.value);
                setReviewer('');
              }}
            >
              {evidence.map((e) => (
                <option key={evidenceKey(e.reference)} value={evidenceKey(e.reference)}>
                  {e.label}
                </option>
              ))}
            </Select>
          </Field>
          <p className="muted-copy">{selected.description}</p>
          <Field id="proposal-reviewer" label="Independent reviewer (preview)">
            <Select
              id="proposal-reviewer"
              value={availableReviewer}
              onChange={(e) => setReviewer(e.target.value)}
            >
              <option value="">Awaiting assignment</option>
              {reviewers.map((r) => (
                <option value={r.id} key={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
          </Field>
          <p className="muted-copy">
            Authors and linked evidence contributors cannot independently review their own work. No
            actual appointment is made.
          </p>
        </div>
        {fields.map(([field, label]) => (
          <Text key={field} name={field} label={label} initial={record?.draft[field]} long />
        ))}
        <FeedbackNotice feedback={feedback} />
      </FormCard>
      <aside className="proposal-aside">
        <Card className="research-form-card">
          <h3>Submission guidance</h3>
          <p>
            Describe the idea in plain language. Document relevant alternatives, evidence, rights
            and limitations before requesting triage.
          </p>
          <dl className="contributor-details">
            <div>
              <dt>Author</dt>
              <dd>{env.actor.name}</dd>
            </div>
            <div>
              <dt>Revision</dt>
              <dd>{record ? record.revision + 1 : 1}</dd>
            </div>
            <div>
              <dt>Initial stage</dt>
              <dd>Draft — private to author</dd>
            </div>
          </dl>
          <Alert title="Do not enter real confidential data">
            Use fictional details only. This interface cannot provide production confidentiality.
          </Alert>
        </Card>
        <Card className="research-form-card">
          <h3>Review process</h3>
          <ol className="proposal-mini-steps">
            {coreStages.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p className="muted-copy">
            Publication or release requires separately authorized decisions.
          </p>
        </Card>
      </aside>
    </div>
  );
}
export function NewProposal({
  projectId,
  experimentId,
  datasetId,
  versionId,
}: {
  projectId?: string;
  experimentId?: string;
  datasetId?: string;
  versionId?: string;
}) {
  const { env } = useProposals();
  if (!env.actor.active) return <Unavailable />;
  return (
    <div className="page-stack proposal-page">
      <Link className="text-link" href={proposalPath}>
        Back to proposals
      </Link>
      <div>
        <h1>New improvement proposal</h1>
        <p className="lead">
          Write a structured idea and attach a versioned evidence reference where applicable.
        </p>
      </div>
      <PreviewNotice />
      <DraftForm
        initialProject={projectId}
        initialExperiment={experimentId}
        initialDataset={datasetId}
        initialVersion={versionId}
      />
    </div>
  );
}
function Lifecycle({ record }: { record: ProposalRecord }) {
  const idx = coreStages.indexOf(record.stage);
  return (
    <Card className="proposal-lifecycle">
      <h2>Proposal lifecycle</h2>
      <ol>
        {coreStages.map((stage, i) => (
          <li key={stage} className={i === idx ? 'current' : i < idx ? 'done' : ''}>
            <span className="proposal-step-dot">{i < idx ? '✓' : i + 1}</span>
            <span>
              {stage === 'Community discussion' && record.draft.visibility === 'confidential'
                ? 'Confidential discussion'
                : stage}
            </span>
            {i === idx && <small>Current</small>}
          </li>
        ))}
        <li>
          <span className="proposal-step-dot">
            <LockKeyhole size={14} aria-hidden="true" />
          </span>
          <span>Publication / release</span>
          <small>Separate authority</small>
        </li>
      </ol>
    </Card>
  );
}
function ProposalActions({ p }: { p: ProposalRecord }) {
  const { env, dispatch } = useProposals();
  const { report, feedback } = useFeedback();
  const access = accessFor(env, p);
  const next = nextProposalStages(env, p);
  const [editing, setEditing] = useState(false);
  if (!env.actor.active) return null;
  const doCommand = (command: Parameters<typeof dispatch>[0]) => report(dispatch(command));
  const scope = env.actor.active;
  const canRevise = access.author && ['Draft', 'Changes requested', 'Deferred'].includes(p.stage);
  const canRecuse =
    access.reviewer &&
    ['Technical triage', 'Community discussion', 'Independent validation'].includes(p.stage);
  return (
    <div className="page-stack">
      {access.author &&
        p.stage === 'Implementation or experimentation' &&
        env.evidence(p.projectId).some((e) => e.reference.kind !== 'concept') && (
          <FormCard
            title="Attach exploration evidence"
            submit="Save evidence reference"
            onSubmit={(d) => {
              const selected = env
                .evidence(p.projectId)
                .find((e) => evidenceKey(e.reference) === value(d, 'evidence'));
              return (
                !!selected &&
                doCommand({ type: 'link-evidence', scope, id: p.id, evidence: selected.reference })
              );
            }}
          >
            <Choice
              name="evidence"
              label="Versioned exploration evidence"
              options={env
                .evidence(p.projectId)
                .filter((e) => e.reference.kind !== 'concept')
                .map((e) => ({ value: evidenceKey(e.reference), label: e.label }))}
            />
            <p className="muted-copy">
              Attaching a reference does not validate the experiment or authorize release.
            </p>
          </FormCard>
        )}
      {access.author &&
        p.stage === 'Technical triage' &&
        !p.draft.reviewerId &&
        eligibleReviewers(env, p.projectId, p.authorId, p.draft.evidence, p.recused).length > 0 && (
          <FormCard
            title="Assign preview reviewer"
            submit="Assign reviewer"
            onSubmit={(d) =>
              doCommand({
                type: 'assign-reviewer',
                scope,
                id: p.id,
                reviewerId: value(d, 'reviewer'),
              })
            }
          >
            <Choice
              name="reviewer"
              label="Eligible independent reviewer"
              options={eligibleReviewers(
                env,
                p.projectId,
                p.authorId,
                p.draft.evidence,
                p.recused,
              ).map((r) => ({ value: r.id, label: r.name }))}
            />
          </FormCard>
        )}
      {canRevise && (
        <>
          <Button variant="secondary" onClick={() => setEditing(!editing)}>
            {editing ? 'Close revision editor' : 'Revise proposal'}
          </Button>
          {editing && <DraftForm record={p} />}
        </>
      )}
      {next.length > 0 ? (
        <FormCard
          key={p.stage + ':' + p.revision}
          title={access.reviewer ? 'Independent scientific review' : 'Proposal actions'}
          submit="Record proposal transition"
          onSubmit={(d) =>
            doCommand({
              type: 'transition',
              scope,
              id: p.id,
              next: value(d, 'next') as ProposalStage,
              note: value(d, 'note'),
              checks: d.getAll('checks').map(String) as ScientificCheck[],
            })
          }
        >
          {p.stage === 'Independent validation' && access.reviewer && (
            <>
              {!evidenceReady(p, access.evidence) && (
                <Alert tone="warning" title="Evidence gate not met">
                  The linked experiment must be independently validated (or document a negative
                  result), or the dataset version must remain eligible. A concept alone cannot
                  support a research or implementation recommendation.
                </Alert>
              )}
              <fieldset className="research-fieldset">
                <legend>Scientific review checklist</legend>
                {scientificChecks.map((c) => (
                  <label className="contributor-checkbox" key={c}>
                    <Checkbox name="checks" value={c} />
                    {c}
                  </label>
                ))}
              </fieldset>
              <p className="muted-copy">
                Check every criterion before recommending. Explain any non-applicable criterion in
                the rationale.
              </p>
            </>
          )}
          <Choice
            name="next"
            label="Next proposal stage"
            options={next.map((s) => ({
              value: s,
              label:
                s === 'Community discussion' && p.draft.visibility === 'confidential'
                  ? 'Confidential discussion'
                  : s,
            }))}
          />
          <Text name="note" label="Decision rationale" long />
          <p className="muted-copy">
            {access.reviewer
              ? 'Preview scientific and technical recommendation only; no official release approval.'
              : 'This transition does not authorize compute or model release.'}
          </p>
        </FormCard>
      ) : (
        <Card className="research-form-card">
          <h2>Review status</h2>
          <p className="muted-copy">
            {p.stage === 'Technical recommendation'
              ? 'Recommendation recorded. Formal technical decision, integrated testing and release authorization remain pending.'
              : p.draft.reviewerId
                ? 'No action available for your current role and stage.'
                : 'Awaiting an eligible independent reviewer.'}
          </p>
        </Card>
      )}
      {canRecuse && (
        <details className="proposal-disclosure">
          <summary>Declare a conflict / recuse</summary>
          <FormCard
            title="Reviewer recusal"
            submit="Record recusal"
            onSubmit={(d) => doCommand({ type: 'recuse', scope, id: p.id, note: value(d, 'note') })}
          >
            <Text name="note" label="Conflict rationale" long />
          </FormCard>
        </details>
      )}
      <FeedbackNotice feedback={feedback} />
    </div>
  );
}
export function ProposalDetail({ id }: { id: string }) {
  const { env, detail, dispatch } = useProposals();
  const release = useReleaseCandidates();
  const { report, feedback } = useFeedback();
  const p = detail(id);
  if (!p || !env.actor.active) return <Unavailable detail />;
  const access = accessFor(env, p);
  const project = env.projects.find(({ project }) => project.id === p.projectId)?.project;
  const reviewer = eligibleReviewers(
    env,
    p.projectId,
    p.authorId,
    p.draft.evidence,
    p.recused,
  ).find((r) => r.id === p.draft.reviewerId);
  return (
    <div className="page-stack proposal-page">
      <nav className="experiment-breadcrumb" aria-label="Proposal breadcrumbs">
        <Link href={proposalPath} className="text-link">
          Improvement proposals
        </Link>
        <span>/</span>
        <span>{p.id}</span>
      </nav>
      <div className="page-heading">
        <div>
          <div className="research-inline">
            <Badge>{p.draft.category}</Badge>
            <Badge tone={stageTone(p.stage)}>{proposalStageLabel(p)}</Badge>
            {p.draft.visibility === 'confidential' && <Badge tone="warning">Confidential</Badge>}
          </div>
          <h1>{p.draft.title}</h1>
          <p className="lead">
            {p.authorName} · Revision {p.revision} · {p.owner.label}
          </p>
        </div>
      </div>
      <PreviewNotice />
      <Lifecycle record={p} />
      <div className="proposal-detail-layout">
        <div className="page-stack">
          <Card className="research-form-card proposal-content">
            <div className="research-inline">
              <BookOpen size={19} />
              <h2>Proposal</h2>
            </div>
            {fields.map(([field, label]) => (
              <section key={field}>
                <h3>{label}</h3>
                <p>{p.draft[field]}</p>
              </section>
            ))}
          </Card>
          <Card className="research-form-card">
            <div className="research-inline">
              <MessageCircle size={19} />
              <h2>
                {p.draft.visibility === 'confidential' ? 'Confidential discussion' : 'Discussion'}
              </h2>
            </div>
            {p.comments.length ? (
              p.comments.map((c, i) => (
                <div className="proposal-comment" key={i}>
                  <strong>{c.name}</strong>
                  <small>Revision {c.revision}</small>
                  <p>{c.body}</p>
                </div>
              ))
            ) : (
              <p className="muted-copy">No discussion notes yet.</p>
            )}
            {access.canComment && (
              <FormCard
                title="Add discussion note"
                submit="Post discussion note"
                reset
                onSubmit={(d) =>
                  report(
                    dispatch({
                      type: 'comment',
                      scope: env.actor.active!,
                      id: p.id,
                      body: value(d, 'comment'),
                    }),
                  )
                }
              >
                <Text name="comment" label="Discussion note" long />
              </FormCard>
            )}
            <FeedbackNotice feedback={feedback} />
          </Card>
          <Card className="research-form-card">
            <h2>Revision and decision history</h2>
            <ol className="contributor-timeline">
              {[...p.history].reverse().map((h, i) => (
                <li key={i}>
                  <strong>
                    {h.stage === 'Community discussion' && p.draft.visibility === 'confidential'
                      ? 'Confidential discussion'
                      : h.stage}
                  </strong>
                  <p>
                    {h.name} · Revision {h.revision}
                  </p>
                  <p>{h.note}</p>
                </li>
              ))}
            </ol>
            {p.reviews.map((r, i) => (
              <div className="proposal-review-record" key={i}>
                <strong>
                  {r.outcome} · Revision {r.revision}
                </strong>
                <p>{r.rationale}</p>
                <p>
                  {r.checks.length} of {scientificChecks.length} criteria recorded.
                </p>
              </div>
            ))}
            {p.revisions.length > 1 && (
              <details>
                <summary>Prior revisions ({p.revisions.length - 1})</summary>
                {p.revisions
                  .slice(0, -1)
                  .reverse()
                  .map((r) => (
                    <details key={r.number}>
                      <summary>
                        Revision {r.number} · {r.draft.title}
                      </summary>
                      <dl className="contributor-details">
                        {fields.map(([field, label]) => (
                          <div key={field}>
                            <dt>{label}</dt>
                            <dd>{r.draft[field]}</dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  ))}
              </details>
            )}
          </Card>
        </div>
        <aside className="proposal-aside">
          <Card className="research-form-card">
            <div className="research-inline">
              <ShieldCheck size={19} />
              <h2>Review and attribution</h2>
            </div>
            <dl className="contributor-details">
              <div>
                <dt>Author</dt>
                <dd>{p.authorName}</dd>
              </div>
              <div>
                <dt>Independent reviewer</dt>
                <dd>{reviewer?.name ?? 'Awaiting eligible assignment'}</dd>
              </div>
              <div>
                <dt>Context</dt>
                <dd>
                  {project ? (
                    <Link className="text-link" href={'/labs/research/' + project.id}>
                      {project.name}
                    </Link>
                  ) : (
                    'Personal concept'
                  )}
                </dd>
              </div>
              <div>
                <dt>Review visibility</dt>
                <dd>
                  {p.draft.visibility === 'confidential'
                    ? 'Author and assigned reviewer'
                    : 'Eligible community context'}
                </dd>
              </div>
            </dl>
            <p className="muted-copy">
              Attribution is separate from any funded contributor reward.
            </p>
          </Card>
          <Card className="research-form-card">
            <h2>Evidence reference</h2>
            {access.evidence ? (
              <>
                <strong>{access.evidence.label}</strong>
                <p className="muted-copy">{access.evidence.description}</p>
                <Badge tone={evidenceReady(p, access.evidence) ? 'success' : 'warning'}>
                  {evidenceReady(p, access.evidence)
                    ? 'Preview evidence eligible'
                    : 'Validation pending'}
                </Badge>
                {access.evidence.href && (
                  <Link href={access.evidence.href} className={buttonClass('secondary')}>
                    Inspect linked evidence
                  </Link>
                )}
              </>
            ) : (
              <Alert tone="warning" title="Evidence unavailable">
                The linked metadata is not accessible in this context.
              </Alert>
            )}
            <p className="muted-copy">
              Eligibility here is not a measured result or official scientific finding.
            </p>
          </Card>
          {release.sources.some((source) => source.proposalId === p.id) && (
            <Card className="research-form-card">
              <h2>Model integration</h2>
              <Badge tone="success">Eligible for candidate intake</Badge>
              <p className="muted-copy">
                The recommendation is not release authorization. Integrated comparisons and separate
                review remain required.
              </p>
              <Link
                className={buttonClass('secondary')}
                href={
                  release.role === 'integration'
                    ? '/labs/releases/new?proposal=' + encodeURIComponent(p.id)
                    : '/labs/releases'
                }
              >
                {release.role === 'integration'
                  ? 'Prepare release candidate'
                  : 'Inspect release management'}
              </Link>
            </Card>
          )}
          <ProposalActions p={p} />
        </aside>
      </div>
    </div>
  );
}
