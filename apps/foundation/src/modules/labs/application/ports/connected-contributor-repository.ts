import type {
  ProgrammeState,
  ProgrammeApplicationInput,
  ProgrammeApplicantView,
  ProgrammeAction,
  ProgrammeReviewView,
  ProgrammeProfileInput,
  ProgrammeProfile,
  ProgrammeDesignation,
  ProgrammePublicProfile,
} from '@neumae/contracts';

export interface ConnectedContributorRepository {
  state(): Promise<ProgrammeState>;
  submit(input: ProgrammeApplicationInput): Promise<ProgrammeApplicantView>;
  applicantAction(id: string, input: ProgrammeAction): Promise<void>;
  review(): Promise<readonly ProgrammeReviewView[]>;
  reviewAction(id: string, input: ProgrammeAction): Promise<void>;
  profile(input: ProgrammeProfileInput): Promise<void>;
  members(): Promise<readonly ProgrammeProfile[]>;
  designation(id: string, input: ProgrammeDesignation): Promise<void>;
  directory(): Promise<readonly ProgrammePublicProfile[]>;
}
