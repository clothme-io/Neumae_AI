/** Public-facing mock registry contract v0.1. Not an approved backend API. */
export type ModelCapability = 'Text' | 'Code' | 'Multimodal';
export type ModelStage = 'Research' | 'Candidate' | 'Archive';
export type RegistryModelDto = Readonly<{
  id: string;
  displayName: string;
  family: string;
  version: string;
  description: string;
  capability: ModelCapability;
  stage: ModelStage;
  parametersLabel: string;
  updatedOn: string;
  synthetic: true;
}>;
export type RegistryFilter = Readonly<{
  query: string;
  capability: ModelCapability | 'All';
  stage?: ModelStage | 'All';
}>;

export * from './workspace-preview';
export * from './model-release';

export * from './contributor-preview';
export * from './research-preview';
export * from './dataset-preview';
export * from './proposal-preview';

export * from './release-candidate-preview';

// Actual BE-01 operational contract; separate from all preview DTOs.
export type {
  Service as PlatformService,
  Mode as PlatformMode,
  CheckStatus as PlatformCheckStatus,
  Liveness as PlatformLiveness,
  Readiness as PlatformReadiness,
  ApiError as PlatformApiError,
} from './platform-v1';

// Actual BE-02 account contract, separate from synthetic preview DTOs.
export type {
  AccountSnapshot,
  AccountIdentity,
  AccountTenant,
  AccountWorkspace,
  AccountMembership,
  AccountSession,
  AccountOnboardingInput,
  AccountContext,
  AccountInvitationInput,
  AccountInvitation,
  AccountError,
  AccountRoleInput,
  AccountCodeInput,
  AccountCreateOrganization,
  AccountCreateWorkspace,
  AccountRename,
  AccountInvitationSummary,
} from './platform-v1';

export type {
  ProgrammeApplicationInput,
  ProgrammeApplication,
  ProgrammeEvent,
  ProgrammeApplicantView,
  ProgrammeReviewView,
  ProgrammePublicProfile,
  ProgrammeProfile,
  ProgrammeState,
  ProgrammeAction,
  ProgrammeProfileInput,
  ProgrammeDesignation,
} from './platform-v1';

export type {
  ModelProjectInput,
  ModelProjectRecord,
  ModelVersionInput,
  ModelVersionRecord,
  ModelReleaseEvent,
  ModelRegistryState,
  ModelReleaseAction,
  ModelPublicRelease,
  ModelArtifactProgress,
} from './platform-v1';

export type {
  ImprovementProposalDocument,
  ImprovementProposalInput,
  ImprovementProposalRevise,
  ImprovementProposalAction,
  ImprovementProposalCommentInput,
  ImprovementProposalQueueItem,
  ImprovementProposalSummary,
  ImprovementProposalRevision,
  ImprovementProposalEvent,
  ImprovementProposalComment,
  ImprovementProposalDetail,
  AiRuntimeProfile,
} from './platform-v1';

export type {
  RuntimeExecutionEvent,
  RuntimeExecutionInput,
  RuntimeExecutionRecord,
} from './platform-v1';

export type {
  CloudProjectCreate,
  CloudProjectUpdate,
  CloudProjectRecord,
  CloudProjectDetail,
  CloudEnvironmentCreate,
  CloudEnvironmentUpdate,
  CloudEnvironmentRecord,
  CloudServicePlanCreate,
  CloudServicePlanUpdate,
  CloudServicePlanRecord,
} from './platform-v1';

export type {
  CloudProviderCatalog,
  CloudProviderOffer,
  CloudProviderCatalogPage,
} from './platform-v1';

export type {
  CloudPricingPolicy,
  CloudPricingSelection,
  CloudPricingCompareInput,
  CloudQuoteCreate,
  CloudPricingEstimate,
  CloudPlanningQuote,
  CloudTenantPlanningBudget,
  CloudTenantPlanningBudgetSet,
} from './platform-v1';

export type {
  CloudBlueprintNode,
  CloudTemplateNode,
  CloudTemplateVersion,
  CloudBlueprintComponentSelection,
  CloudBlueprintSpec,
  CloudBlueprintCreate,
  CloudBlueprintEstimateLine,
  CloudBlueprintEstimate,
  CloudBlueprintPreview,
  CloudBlueprintRecord,
} from './platform-v1';

export type {
  CloudCredentialSlotCreate,
  CloudCredentialSlot,
  CloudDeploymentCreate,
  CloudDeploymentRecord,
  CloudDeploymentEvent,
} from './platform-v1';

export type {
  CloudBillingReserveInput,
  CloudBillingReservation,
  CloudBillingReceipt,
  CloudBillingReconciliation,
  CloudBillingDetail,
  CloudBillingPeriod,
} from './platform-v1';
