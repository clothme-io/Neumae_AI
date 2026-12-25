import type {
  ContributorDiscipline,
  DatasetContribution,
  DatasetSummary,
  Experiment,
  ResearchSummary,
} from '@neumae/contracts';

type ScopedWork = {
  projects: readonly ResearchSummary[];
  contributions: readonly DatasetContribution[];
};

export function summarizeContributorWork({ projects, contributions }: ScopedWork) {
  return {
    projects: projects.length,
    contributions: contributions.length,
    approved: contributions.filter((c) => c.status === 'Approved').length,
    inReview: contributions.filter(
      (c) => c.status === 'Submitted' || c.status === 'Independent review',
    ).length,
    needsAttention: contributions.filter((c) => c.status === 'Changes requested').length,
  };
}

export function summarizeResearchWork(
  experiments: readonly Pick<Experiment, 'author' | 'contributors' | 'reviewer' | 'stage'>[],
  identityId: string,
) {
  const mine = experiments.filter(
    (experiment) =>
      experiment.author === identityId || experiment.contributors.includes(identityId),
  );
  return {
    experiments: mine.length,
    validated: mine.filter((experiment) => experiment.stage === 'Validated').length,
    assignedReviews: experiments.filter(
      (experiment) =>
        experiment.reviewer === identityId &&
        (experiment.stage === 'Review requested' || experiment.stage === 'Independent validation'),
    ).length,
  };
}

export function recommendResearch(
  projects: readonly ResearchSummary[],
  mine: readonly ResearchSummary[],
  discipline: ContributorDiscipline,
  canJoin: (id: string) => boolean,
): ResearchSummary[] {
  const current = new Set(mine.map((project) => project.id));
  return projects.filter(
    (project) =>
      project.status === 'active' &&
      project.visibility !== 'private' &&
      project.disciplines.includes(discipline) &&
      !current.has(project.id) &&
      canJoin(project.id),
  );
}

export function recommendDatasets(
  datasets: readonly DatasetSummary[],
  canContribute: (id: string) => boolean,
): DatasetSummary[] {
  return datasets.filter(
    (dataset) => dataset.open && dataset.status !== 'Archived' && canContribute(dataset.id),
  );
}
