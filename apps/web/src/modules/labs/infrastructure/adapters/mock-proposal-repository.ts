import { scientificChecks } from '@neumae/contracts';
import type {
  ProposalCommand,
  ProposalDraft,
  ProposalRecord,
  ProposalStage,
} from '@neumae/contracts';
import type {
  ProposalRepository,
  ProposalSnapshot,
  ProposalResult,
} from '../../application/ports/proposal-repository';
import {
  accessFor,
  canReadProposal,
  checksComplete,
  evidenceFor,
  eligibleReviewers,
  nextProposalStages,
  projectFor,
  scopeMatches,
  validateProposal,
  type ProposalEnvironment,
} from '../../domain/proposals';
import { validText } from '../../domain/contributors';

const example: ProposalDraft = {
  title: 'Standardized baseline comparison',
  category: 'Research',
  visibility: 'community',
  problem: 'Different evaluation protocols make fictional model comparisons hard to reproduce.',
  solution: 'Use a versioned baseline, paired example set and documented comparison protocol.',
  rationale: 'Pinned versions make the comparison inspectable and reproducible.',
  benefits: 'Report baseline and candidate accuracy, then document any regression.',
  alternatives: 'Unpaired comparisons; compare against the existing protocol.',
  compatibility: 'Preserve existing model interfaces; no runtime change proposed.',
  safety: 'Use fictional evaluation inputs and inspect limitations before any recommendation.',
  resources: 'No live compute requested; browser-local demonstration only.',
  methodology: 'Review the linked baseline comparison and its documented reproduction notes.',
  rights: 'Synthetic example metadata only; real licenses and rights require separate review.',
  limitations: 'Fabricated metrics; no real model was evaluated.',
  evidence: { kind: 'experiment', experimentId: 'baseline-comparison' },
  reviewerId: 'riley',
};
const owner = {
  tenantId: 'research',
  workspaceId: 'research-labs',
  label: 'Research Collective',
  kind: 'community' as const,
};
function seed(
  id: string,
  draft: ProposalDraft,
  stage: ProposalStage,
  authorId: string,
  authorName: string,
): ProposalRecord {
  return {
    id,
    draft,
    stage,
    authorId,
    authorName,
    owner,
    projectId: 'efficient-inference',
    revision: 1,
    revisions: [{ number: 1, draft }],
    history: [
      { stage, authorId, name: authorName, note: 'Seeded fictional review scenario.', revision: 1 },
    ],
    comments: [],
    reviews: [],
    recused: [],
  };
}
function recommendedSeed(id: string, draft: ProposalDraft): ProposalRecord {
  const p = seed(id, draft, 'Technical recommendation', 'casey', 'Casey Chen');
  const rationale = 'Synthetic independent review of ' + draft.title.toLowerCase() + '.';
  return {
    ...p,
    history: [
      {
        stage: 'Independent validation',
        authorId: 'casey',
        name: 'Casey Chen',
        note: 'Submitted fictional model-change evidence.',
        revision: 1,
      },
      {
        stage: 'Technical recommendation',
        authorId: 'riley',
        name: 'Riley Park',
        note: rationale,
        revision: 1,
      },
    ],
    reviews: [
      {
        reviewerId: 'riley',
        revision: 1,
        checks: [...scientificChecks],
        rationale,
        outcome: 'Technical recommendation',
      },
    ],
  };
}
function initial(): ProposalSnapshot {
  return {
    records: structuredClone([
      seed('NIP-0001', example, 'Independent validation', 'casey', 'Casey Chen'),
      seed(
        'NIP-0002',
        {
          ...example,
          title: 'Document evaluation dataset provenance',
          category: 'Informational',
          evidence: {
            kind: 'dataset',
            datasetId: 'math-reasoning',
            versionId: 'math-reasoning-v1',
          },
          solution: 'Document versioned dataset provenance and contribution attribution.',
          methodology: 'Inspect the published version metadata, not raw model outputs.',
        },
        'Community discussion',
        'jordan',
        'Jordan Lee',
      ),
      seed(
        'NIP-0003',
        {
          ...example,
          title: 'Confidential evaluation isolation review',
          category: 'Security',
          visibility: 'confidential',
          evidence: { kind: 'concept' },
          problem: 'Review fictional isolation requirements.',
          solution: 'Document defensive isolation and scoped review requirements.',
        },
        'Technical triage',
        'casey',
        'Casey Chen',
      ),
      recommendedSeed('NIP-0004', {
        ...example,
        title: 'Paired evaluation coverage protocol',
        category: 'Implementation',
        problem: 'Fictional coverage comparisons are not consistently versioned.',
        solution: 'Integrate a pinned paired coverage evaluation protocol.',
        evidence: { kind: 'experiment', experimentId: 'paired-coverage' },
      }),
      recommendedSeed('NIP-0005', {
        ...example,
        title: 'Response format consistency',
        category: 'Implementation',
        problem: 'Synthetic response format cases use inconsistent output conventions.',
        solution: 'Include a versioned response format compatibility check.',
        benefits: 'Report fictional format-consistency results on a paired test set.',
        methodology: 'Inspect the independently validated formatting evaluation.',
        evidence: { kind: 'experiment', experimentId: 'format-coverage' },
      }),
    ]),
  };
}
const fail = (error: string): ProposalResult => ({ ok: false, error });
function save(snapshot: ProposalSnapshot, record: ProposalRecord, message: string): ProposalResult {
  return {
    ok: true,
    id: record.id,
    message,
    snapshot: { records: [...snapshot.records.filter((p) => p.id !== record.id), record] },
  };
}
function execute(
  s: ProposalSnapshot,
  env: ProposalEnvironment,
  c: ProposalCommand,
): ProposalResult {
  const actor = env.actor;
  if (!scopeMatches(env, c.scope) || !actor.identityId || !actor.owner)
    return fail('Your active workspace has changed. Choose an authorized context.');
  if (c.type === 'create') {
    if (s.records.some((p) => p.id === c.id) || !validText(c.id, 4, 80))
      return fail('Proposal identifier unavailable.');
    const error = validateProposal(env, c.projectId, actor.identityId, c.draft);
    if (error) return fail(error);
    const draft = structuredClone(c.draft);
    const record: ProposalRecord = {
      id: c.id,
      authorId: actor.identityId,
      authorName: actor.name,
      owner: projectFor(env, c.projectId)?.project.owner ?? actor.owner,
      projectId: c.projectId,
      draft,
      stage: 'Draft',
      revision: 1,
      revisions: [{ number: 1, draft }],
      history: [
        {
          stage: 'Draft',
          authorId: actor.identityId,
          name: actor.name,
          note: 'Created fictional proposal draft.',
          revision: 1,
        },
      ],
      comments: [],
      reviews: [],
      recused: [],
    };
    return save(s, record, 'Saved proposal draft.');
  }
  const existing = s.records.find((p) => p.id === c.id);
  if (!existing || !canReadProposal(env, existing))
    return fail('Proposal unavailable in this context.');
  const p = structuredClone(existing);
  const access = accessFor(env, p);
  function event(stage: ProposalStage, note: string) {
    p.stage = stage;
    p.history.push({
      stage,
      authorId: actor.identityId!,
      name: actor.name,
      note,
      revision: p.revision,
    });
  }
  switch (c.type) {
    case 'revise': {
      if (!access.author || !['Draft', 'Changes requested', 'Deferred'].includes(p.stage))
        return fail('Only the author can revise a draft or returned proposal.');
      const error = validateProposal(env, p.projectId, p.authorId, c.draft, p.recused);
      if (error) return fail(error);
      // A confidential record cannot be widened through revision or expose earlier content.
      if (p.draft.visibility === 'confidential' && c.draft.visibility !== 'confidential')
        return fail('Confidential proposals cannot be made public through revision.');
      p.draft = structuredClone(c.draft);
      p.revision++;
      p.revisions.push({ number: p.revision, draft: p.draft });
      event('Draft', 'Saved revised proposal.');
      return save(s, p, 'Saved proposal revision.');
    }
    case 'link-evidence': {
      if (
        !access.author ||
        p.stage !== 'Implementation or experimentation' ||
        c.evidence.kind === 'concept' ||
        !evidenceFor(env, p.projectId, c.evidence)
      )
        return fail('Choose available versioned evidence during the exploration stage.');
      p.draft = { ...p.draft, evidence: structuredClone(c.evidence) };
      p.revision++;
      p.revisions.push({ number: p.revision, draft: p.draft });
      if (
        p.draft.reviewerId &&
        !eligibleReviewers(env, p.projectId, p.authorId, p.draft.evidence, p.recused).some(
          (r) => r.id === p.draft.reviewerId,
        )
      ) {
        p.draft = { ...p.draft, reviewerId: '' };
        event('Changes requested', 'New evidence requires an independent reviewer assignment.');
      } else event(p.stage, 'Attached a versioned evidence reference.');
      return save(s, p, 'Updated evidence reference.');
    }
    case 'assign-reviewer': {
      if (
        !access.author ||
        p.stage !== 'Technical triage' ||
        p.draft.reviewerId ||
        !eligibleReviewers(env, p.projectId, p.authorId, p.draft.evidence, p.recused).some(
          (r) => r.id === c.reviewerId,
        )
      )
        return fail(
          'Choose an eligible unconflicted preview reviewer while assignment is pending.',
        );
      p.draft = { ...p.draft, reviewerId: c.reviewerId };
      p.revision++;
      p.revisions.push({ number: p.revision, draft: p.draft });
      event(p.stage, 'Assigned an independent preview reviewer.');
      return save(s, p, 'Assigned preview reviewer.');
    }
    case 'transition': {
      if (!nextProposalStages(env, p).includes(c.next))
        return fail('This transition is unavailable for your role or evidence.');
      if (!validText(c.note, 3, 1500)) return fail('Provide a concise transition rationale.');
      if (c.next === 'Technical triage') {
        const error = validateProposal(env, p.projectId, p.authorId, p.draft, p.recused);
        if (error) return fail(error);
      }
      if (c.next === 'Technical recommendation' && !checksComplete(c.checks))
        return fail('Complete all independent scientific review criteria.');
      if (p.stage === 'Independent validation' && access.reviewer)
        p.reviews.push({
          reviewerId: actor.identityId,
          revision: p.revision,
          checks: [...c.checks],
          rationale: c.note,
          outcome: c.next,
        });
      event(c.next, c.note);
      return save(s, p, 'Recorded preview transition: ' + c.next + '.');
    }
    case 'comment':
      if (!access.canComment || !validText(c.body, 3, 1500))
        return fail('Discussion is not available or the message is incomplete.');
      p.comments.push({
        authorId: actor.identityId,
        name: actor.name,
        body: c.body,
        revision: p.revision,
      });
      return save(s, p, 'Added discussion note.');
    case 'recuse':
      if (
        !access.reviewer ||
        !['Technical triage', 'Community discussion', 'Independent validation'].includes(p.stage) ||
        !validText(c.note, 3, 1500)
      )
        return fail('Only an assigned active reviewer can record a recusal.');
      p.recused.push(actor.identityId);
      p.draft = { ...p.draft, reviewerId: '' };
      event('Changes requested', 'Reviewer recused: ' + c.note);
      return save(s, p, 'Recorded recusal. Author must select a different reviewer.');
  }
}
export const mockProposalRepository: ProposalRepository = {
  initial,
  visible: (s, env) => s.records.filter((p) => canReadProposal(env, p)),
  detail: (s, env, id) => s.records.find((p) => p.id === id && canReadProposal(env, p)) ?? null,
  execute,
};
