import { describe, expect, it } from 'vitest';
import type { DatasetContribution, DatasetSummary, ResearchSummary } from '@neumae/contracts';
import {
  recommendDatasets,
  recommendResearch,
  summarizeContributorWork,
  summarizeResearchWork,
} from './contributor-dashboard';

const project: ResearchSummary = {
  id: 'example',
  name: 'Fictional project',
  description: 'Fictional research',
  category: 'Evaluation',
  visibility: 'community',
  baseline: { id: 'model', version: '0.1', label: 'Reference', capability: 'Text' },
  disciplines: ['researcher'],
  status: 'active',
};
const dataset: DatasetSummary = {
  id: 'dataset',
  name: 'Fictional dataset',
  description: 'Fictional records',
  category: 'Mathematics',
  language: 'English',
  kind: 'Question and answer',
  visibility: 'public',
  permittedUses: ['evaluation'],
  open: true,
  versionId: 'v1',
  versionNumber: 1,
  recordCount: 1,
  status: 'Published',
};
const contribution: DatasetContribution = {
  id: 'example-contribution',
  datasetId: 'dataset',
  authorId: 'demo',
  authorName: 'Demo',
  operation: 'add',
  targetId: '',
  baseVersionId: 'v1',
  example: {
    input: 'Fictional question',
    output: 'Fictional answer',
    explanation: '',
    source: 'Synthetic example',
    rights: 'original',
    permittedUses: ['evaluation'],
  },
  reviewerId: 'reviewer',
  status: 'Draft',
  history: [],
  includedIn: '',
};

describe('contributor dashboard projections', () => {
  it('counts the scoped records without assuming other kinds of approved contributions', () => {
    const statuses = [
      'Draft',
      'Approved',
      'Independent review',
      'Submitted',
      'Changes requested',
      'Rejected',
    ] as const;
    expect(
      summarizeContributorWork({
        projects: [project],
        contributions: statuses.map((status, i) => ({ ...contribution, id: String(i), status })),
      }),
    ).toEqual({ projects: 1, contributions: 6, approved: 1, inReview: 2, needsAttention: 1 });
    expect(summarizeContributorWork({ projects: [], contributions: [] })).toEqual({
      projects: 0,
      contributions: 0,
      approved: 0,
      inReview: 0,
      needsAttention: 0,
    });
  });

  it('counts only owned or co-authored experiments and pending assigned reviews', () => {
    expect(
      summarizeResearchWork(
        [
          { author: 'demo', contributors: ['demo'], reviewer: 'other', stage: 'Validated' },
          { author: 'other', contributors: ['other', 'demo'], reviewer: 'third', stage: 'Draft' },
          {
            author: 'other',
            contributors: ['other'],
            reviewer: 'demo',
            stage: 'Independent validation',
          },
          { author: 'other', contributors: ['other'], reviewer: 'demo', stage: 'Validated' },
        ],
        'demo',
      ),
    ).toEqual({ experiments: 2, validated: 1, assignedReviews: 1 });
  });

  it('recommends only active, eligible non-private projects matching the chosen discipline', () => {
    const result = recommendResearch(
      [
        project,
        { ...project, id: 'mine' },
        { ...project, id: 'wrong', disciplines: ['engineer'] },
        { ...project, id: 'private', visibility: 'private' },
        { ...project, id: 'archived', status: 'archived' },
        { ...project, id: 'denied' },
      ],
      [{ ...project, id: 'mine' }],
      'researcher',
      (id) => id !== 'denied',
    );
    expect(result.map((p) => p.id)).toEqual(['example']);
  });

  it('does not invite contributions to closed, archived or denied datasets', () => {
    expect(
      recommendDatasets(
        [
          dataset,
          { ...dataset, id: 'closed', open: false },
          { ...dataset, id: 'archived', status: 'Archived' },
          { ...dataset, id: 'denied' },
        ],
        (id) => id !== 'denied',
      ).map((d) => d.id),
    ).toEqual(['dataset']);
  });
});
