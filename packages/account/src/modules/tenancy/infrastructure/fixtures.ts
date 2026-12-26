import type { PreviewState } from '@neumae/contracts';
export function initialPreview(identityId: string | null = 'alex'): PreviewState {
  const state: PreviewState = {
    identityId: null,
    pendingIdentity: null,
    active: null,
    identities: [
      {
        id: 'morgan',
        defaultExperience: 'researcher',
        displayName: 'Morgan Ellis',
        email: 'morgan@example.test',
        synthetic: true,
      },
      {
        id: 'alex',
        defaultExperience: 'personal',
        displayName: 'Alex Morgan',
        email: 'alex@example.test',
        synthetic: true,
      },
      {
        id: 'jordan',
        defaultExperience: 'data-contributor',
        displayName: 'Jordan Lee',
        email: 'jordan@example.test',
        synthetic: true,
      },
      {
        id: 'casey',
        defaultExperience: 'engineer',
        displayName: 'Casey Chen',
        email: 'casey@example.test',
        synthetic: true,
      },
      {
        id: 'riley',
        defaultExperience: 'researcher',
        displayName: 'Riley Park',
        email: 'riley@example.test',
        synthetic: true,
      },
      {
        id: 'taylor',
        defaultExperience: 'researcher',
        displayName: 'Taylor Reed',
        email: 'taylor@example.test',
        synthetic: true,
      },
      {
        id: 'drew',
        defaultExperience: 'engineer',
        displayName: 'Drew Kim',
        email: 'drew@example.test',
        synthetic: true,
      },
    ],
    tenants: [
      { id: 'personal-morgan', name: 'Morgan’s personal tenant', kind: 'personal' },
      { id: 'personal-taylor', name: 'Taylor’s personal tenant', kind: 'personal' },
      { id: 'personal-drew', name: 'Drew’s personal tenant', kind: 'personal' },
      { id: 'personal-alex', name: 'Alex’s personal tenant', kind: 'personal' },
      { id: 'studio', name: 'Northstar Studio', kind: 'organization' },
      { id: 'research', name: 'Research Collective', kind: 'community' },
      { id: 'personal-jordan', name: 'Jordan’s personal tenant', kind: 'personal' },
      { id: 'personal-casey', name: 'Casey’s personal tenant', kind: 'personal' },
      { id: 'personal-riley', name: 'Riley’s personal tenant', kind: 'personal' },
      { id: 'institute', name: 'Atlas Institute', kind: 'institution' },
    ],
    workspaces: [
      {
        id: 'morgan-personal',
        tenantId: 'personal-morgan',
        name: 'Personal workspace',
        product: 'personal',
      },
      {
        id: 'taylor-personal',
        tenantId: 'personal-taylor',
        name: 'Personal workspace',
        product: 'personal',
      },
      {
        id: 'drew-personal',
        tenantId: 'personal-drew',
        name: 'Personal workspace',
        product: 'personal',
      },
      {
        id: 'casey-personal',
        tenantId: 'personal-casey',
        name: 'Personal workspace',
        product: 'personal',
      },
      {
        id: 'riley-personal',
        tenantId: 'personal-riley',
        name: 'Personal workspace',
        product: 'personal',
      },
      {
        id: 'personal',
        tenantId: 'personal-alex',
        name: 'Personal workspace',
        product: 'personal',
      },
      { id: 'studio-cloud', tenantId: 'studio', name: 'Northstar Studio', product: 'cloud' },
      { id: 'research-labs', tenantId: 'research', name: 'Research Collective', product: 'labs' },
      {
        id: 'jordan-personal',
        tenantId: 'personal-jordan',
        name: 'Personal workspace',
        product: 'personal',
      },
      {
        id: 'atlas-enterprise',
        tenantId: 'institute',
        name: 'Atlas Institute',
        product: 'enterprise',
      },
    ],
    memberships: [
      { id: 'm13', tenantId: 'personal-morgan', identityId: 'morgan', role: 'owner' },
      { id: 'm11', tenantId: 'personal-taylor', identityId: 'taylor', role: 'owner' },
      { id: 'm12', tenantId: 'personal-drew', identityId: 'drew', role: 'owner' },
      { id: 'm9', tenantId: 'personal-casey', identityId: 'casey', role: 'owner' },
      { id: 'm10', tenantId: 'personal-riley', identityId: 'riley', role: 'owner' },
      { id: 'm1', tenantId: 'personal-alex', identityId: 'alex', role: 'owner' },
      { id: 'm2', tenantId: 'studio', identityId: 'alex', role: 'owner' },
      { id: 'm3', tenantId: 'studio', identityId: 'casey', role: 'developer' },
      { id: 'm4', tenantId: 'research', identityId: 'alex', role: 'researcher' },
      { id: 'm5', tenantId: 'research', identityId: 'casey', role: 'owner' },
      { id: 'm6', tenantId: 'personal-jordan', identityId: 'jordan', role: 'owner' },
      { id: 'm7', tenantId: 'institute', identityId: 'jordan', role: 'viewer' },
      { id: 'm8', tenantId: 'institute', identityId: 'casey', role: 'owner' },
    ],
    invitations: [
      {
        id: 'i1',
        tenantId: 'studio',
        email: 'engineer@example.test',
        role: 'developer',
        state: 'pending',
      },
    ],
    interests: [],
  };
  if (!identityId || !state.identities.some((i) => i.id === identityId)) return state;
  const personal = state.memberships.find(
    (m) =>
      m.identityId === identityId &&
      state.tenants.some((t) => t.id === m.tenantId && t.kind === 'personal'),
  );
  const workspace = state.workspaces.find((w) => w.tenantId === personal?.tenantId);
  return {
    ...state,
    identityId,
    active: workspace
      ? { identityId, tenantId: workspace.tenantId, workspaceId: workspace.id }
      : null,
  };
}
