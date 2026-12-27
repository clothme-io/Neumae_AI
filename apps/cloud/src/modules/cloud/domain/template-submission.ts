import { findTemplate } from './templates';
export type SubmissionDraft = {
  title: string;
  description: string;
  baseTemplate: string;
  license: string;
  reviewNotes: string;
};
export const submissionLicenses = ['Apache-2.0', 'MIT', 'Other — requires review'] as const;
export function validSubmission(input: SubmissionDraft) {
  return (
    input.title.trim().length > 0 &&
    input.title.trim().length <= 80 &&
    input.description.trim().length > 0 &&
    input.description.trim().length <= 600 &&
    !!findTemplate(input.baseTemplate) &&
    submissionLicenses.some((license) => license === input.license) &&
    input.reviewNotes.trim().length <= 600
  );
}
export const reviewRequirements = [
  'Recipe and dependency validation',
  'Security and isolation review',
  'Licensing and attribution',
  'Verified provider compatibility and pricing',
  'Backup, recovery and deletion behavior',
] as const;
