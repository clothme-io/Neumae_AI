export { WorkspacePreviewProvider } from './composition/provider';
export { usePreview } from './features/preview-context';
export {
  accessibleWorkspaces,
  scopedView,
  roleLabels,
  assignableRoles,
  isAssignableRole,
  canManage,
  makeScope,
  scopeKey,
  resolveScope,
} from './domain/workspace';
export { onboardingTargets } from './domain/onboarding-target';
export { WorkspaceSwitcher } from './features/workspace-switcher';
export { WorkspaceDirectory } from './features/directory';
export { WorkspaceDetail } from './features/workspace-detail';
export { workspaceSections, type WorkspaceSection } from './domain/workspace';
export { activeExperience, accountHome, productHome } from './domain/experience';
export { ConnectedAccountProvider } from './composition/connected-provider';
export { useConnectedAccount } from './features/connected-context';

export {
  CreateOrganizationForm,
  TenantManagement,
  WorkspaceManagement,
  VerifiedWorkspace,
} from './features/connected-management';
