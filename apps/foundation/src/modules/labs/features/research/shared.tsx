'use client';
import Link from 'next/link';
import { useId } from 'react';
import { Alert, Badge, Checkbox, buttonClass } from '@neumae/ui';
import {
  contributorDisciplines,
  type ContributorDiscipline,
  type ResearchSummary,
} from '@neumae/contracts';
import { disciplineNames, visibilityNames } from '../../domain/research';
export const researchPath = '/labs/research';
export const projectPath = (id: string) => researchPath + '/' + id;
export {
  idFor,
  value,
  useFeedback,
  FeedbackNotice,
  Text,
  Choice,
  FormCard,
} from '@/components/preview-form';
export function ResearchNotice() {
  return (
    <Alert title="Research development preview">
      Use fictional information only. Changes stay in this browser session and reset on refresh or
      identity change. No shared backend, uploads, model weights, compute, official validation or
      rewards are connected.
    </Alert>
  );
}
export function ResearchNav() {
  return (
    <nav className="contributor-links" aria-label="Research navigation">
      <Link href={researchPath}>Discover projects</Link>
      <Link href={researchPath + '/mine'}>My projects</Link>
      <Link href={researchPath + '/new'}>Create project</Link>
    </nav>
  );
}
export function ProjectBadges({ p }: { p: ResearchSummary }) {
  return (
    <div className="contributor-badges">
      <Badge tone={p.status === 'active' ? 'success' : 'neutral'}>
        {p.status === 'active' ? 'Active' : 'Archived'}
      </Badge>
      <Badge>{visibilityNames[p.visibility]}</Badge>
      <Badge>{p.category}</Badge>
    </div>
  );
}
export function DisciplineFields({ initial = [] }: { initial?: readonly ContributorDiscipline[] }) {
  const prefix = useId();
  return (
    <fieldset className="research-fieldset">
      <legend>Requested contribution disciplines</legend>
      <div className="research-inline">
        {contributorDisciplines.map((d) => (
          <label key={d} className="contributor-checkbox" htmlFor={prefix + d}>
            <Checkbox
              id={prefix + d}
              name="disciplines"
              value={d}
              defaultChecked={initial.includes(d)}
            />
            {disciplineNames[d]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export function disciplines(data: FormData) {
  return data.getAll('disciplines').map(String) as ContributorDiscipline[];
}
export function BackToProjects() {
  return (
    <Link className={buttonClass('secondary')} href={researchPath}>
      Back to research
    </Link>
  );
}
