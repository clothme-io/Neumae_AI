-- Both surfaces run the same account schema in physically separate databases.
CREATE FUNCTION neumae_actor() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('neumae.actor', true), '')::uuid
$$;
CREATE FUNCTION neumae_tenant() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('neumae.tenant', true), '')::uuid
$$;
CREATE TABLE account_identities (
  id uuid PRIMARY KEY,
  issuer text NOT NULL,
  subject text NOT NULL,
  email text NOT NULL,
  display_name text NOT NULL,
  UNIQUE(issuer, subject)
);
CREATE TABLE account_login_flows (
  digest text PRIMARY KEY,
  nonce text NOT NULL,
  verifier text NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '5 minutes'
);
CREATE TABLE account_sessions (
  id uuid PRIMARY KEY,
  identity_id uuid NOT NULL REFERENCES account_identities(id),
  digest text NOT NULL UNIQUE,
  strong_auth boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '12 hours',
  revoked_at timestamptz
);
CREATE TABLE account_tenants (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 64),
  kind text NOT NULL CHECK (kind IN ('personal','community','organization','institution')),
  created_by uuid NOT NULL REFERENCES account_identities(id)
);
CREATE UNIQUE INDEX account_one_personal_tenant ON account_tenants(created_by) WHERE kind='personal';
CREATE UNIQUE INDEX account_one_community_tenant ON account_tenants(created_by) WHERE kind='community';
CREATE TABLE account_memberships (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES account_tenants(id),
  identity_id uuid NOT NULL REFERENCES account_identities(id),
  role text NOT NULL CHECK (role IN ('owner','administrator','billing-administrator','developer','researcher','data-steward','member','viewer')),
  UNIQUE(tenant_id, identity_id)
);
CREATE TABLE account_workspaces (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES account_tenants(id),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 64),
  product text NOT NULL CHECK (product IN ('personal','labs','cloud','enterprise')),
  UNIQUE(tenant_id,id)
);
CREATE TABLE account_workspace_memberships (
  tenant_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  identity_id uuid NOT NULL,
  PRIMARY KEY(workspace_id,identity_id),
  FOREIGN KEY(tenant_id,workspace_id) REFERENCES account_workspaces(tenant_id,id),
  FOREIGN KEY(tenant_id,identity_id) REFERENCES account_memberships(tenant_id,identity_id) ON DELETE CASCADE
);
CREATE TABLE account_onboarding (
  identity_id uuid NOT NULL REFERENCES account_identities(id),
  path text NOT NULL CHECK (path IN ('community-member','evaluation-contributor','researcher','engineer','data-contributor','academic','personal','family','developer','team','enterprise')),
  tenant_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  focus text NOT NULL DEFAULT '',
  preference text NOT NULL DEFAULT '',
  PRIMARY KEY(identity_id,path),
  FOREIGN KEY(tenant_id, workspace_id) REFERENCES account_workspaces(tenant_id,id),
  FOREIGN KEY(tenant_id, identity_id) REFERENCES account_memberships(tenant_id,identity_id) ON DELETE CASCADE
);
CREATE TABLE account_invitations (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES account_tenants(id),
  email text NOT NULL,
  digest text NOT NULL UNIQUE,
  role text NOT NULL CHECK (role IN ('member','viewer','developer','billing-administrator','data-steward','researcher')),
  created_by uuid NOT NULL REFERENCES account_identities(id),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '48 hours',
  consumed_at timestamptz,
  revoked_at timestamptz
);
CREATE TABLE account_audit (
  id uuid PRIMARY KEY,
  actor_id uuid NOT NULL REFERENCES account_identities(id),
  tenant_id uuid REFERENCES account_tenants(id),
  action text NOT NULL,
  target_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- All runtime-visible data is constrained by local transaction settings, never client input.
ALTER TABLE account_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_identities FORCE ROW LEVEL SECURITY;
CREATE POLICY identities_read ON account_identities FOR SELECT USING (
 id=neumae_actor() OR (issuer=current_setting('neumae.issuer',true) AND subject=current_setting('neumae.subject',true))
);
CREATE POLICY identities_insert ON account_identities FOR INSERT WITH CHECK (
 issuer=current_setting('neumae.issuer',true) AND subject=current_setting('neumae.subject',true)
);
CREATE POLICY identities_update ON account_identities FOR UPDATE USING (
 issuer=current_setting('neumae.issuer',true) AND subject=current_setting('neumae.subject',true)
) WITH CHECK (issuer=current_setting('neumae.issuer',true) AND subject=current_setting('neumae.subject',true));

ALTER TABLE account_login_flows ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_login_flows FORCE ROW LEVEL SECURITY;
CREATE POLICY login_flow ON account_login_flows USING (digest=current_setting('neumae.flow',true))
 WITH CHECK (digest=current_setting('neumae.flow',true));
CREATE POLICY expired_flows ON account_login_flows FOR DELETE USING (expires_at<=now());

ALTER TABLE account_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_sessions FORCE ROW LEVEL SECURITY;
CREATE POLICY session_read ON account_sessions FOR SELECT USING (
 digest=current_setting('neumae.session',true) OR identity_id=neumae_actor()
);
CREATE POLICY session_insert ON account_sessions FOR INSERT WITH CHECK (identity_id=neumae_actor());
CREATE POLICY session_update ON account_sessions FOR UPDATE USING (identity_id=neumae_actor())
 WITH CHECK (identity_id=neumae_actor());

ALTER TABLE account_tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_tenants FORCE ROW LEVEL SECURITY;
ALTER TABLE account_memberships ENABLE ROW LEVEL SECURITY;
-- A non-recursive membership check is needed for the membership table itself.
-- Only the migration owner may bypass its policies; runtime cannot. The helper
-- returns a boolean for the transaction actor and locks its search path.
CREATE FUNCTION neumae_has_membership(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS (SELECT 1 FROM public.account_memberships WHERE tenant_id=target AND identity_id=public.neumae_actor())
$$;
REVOKE ALL ON FUNCTION neumae_has_membership(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION neumae_has_membership(uuid) TO neumae_runtime;
-- A transaction initially sees just its actor's memberships. The application must verify
-- membership before setting the tenant context. Scoped membership writes are additionally
-- authorized by the domain service and locked transactionally.
CREATE POLICY membership_read ON account_memberships FOR SELECT USING (
 identity_id=neumae_actor() OR (tenant_id=neumae_tenant() AND neumae_has_membership(tenant_id))
);
CREATE POLICY membership_insert ON account_memberships FOR INSERT WITH CHECK (
 neumae_actor() IS NOT NULL AND tenant_id=neumae_tenant()
);
CREATE POLICY membership_update ON account_memberships FOR UPDATE USING (
 tenant_id=neumae_tenant() AND neumae_has_membership(tenant_id)
) WITH CHECK (tenant_id=neumae_tenant() AND neumae_has_membership(tenant_id));
CREATE POLICY tenant_read ON account_tenants FOR SELECT USING (
 EXISTS (SELECT 1 FROM account_memberships m WHERE m.tenant_id=account_tenants.id AND m.identity_id=neumae_actor())
);
CREATE POLICY tenant_insert ON account_tenants FOR INSERT WITH CHECK (created_by=neumae_actor());
CREATE POLICY tenant_update ON account_tenants FOR UPDATE USING (
 id=neumae_tenant() AND EXISTS (SELECT 1 FROM account_memberships m WHERE m.tenant_id=account_tenants.id AND m.identity_id=neumae_actor() AND m.role IN ('owner','administrator'))
) WITH CHECK (id=neumae_tenant());

ALTER TABLE account_workspace_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_workspace_memberships FORCE ROW LEVEL SECURITY;
CREATE POLICY workspace_membership_read ON account_workspace_memberships FOR SELECT USING (
 identity_id=neumae_actor() OR (tenant_id=neumae_tenant() AND EXISTS (
 SELECT 1 FROM account_memberships m WHERE m.tenant_id=account_workspace_memberships.tenant_id AND m.identity_id=neumae_actor() AND m.role IN ('owner','administrator')))
);
CREATE POLICY workspace_membership_insert ON account_workspace_memberships FOR INSERT WITH CHECK (
 tenant_id=neumae_tenant() AND EXISTS (
 SELECT 1 FROM account_memberships m WHERE m.tenant_id=account_workspace_memberships.tenant_id AND m.identity_id=neumae_actor() AND m.role IN ('owner','administrator'))
);
ALTER TABLE account_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_workspaces FORCE ROW LEVEL SECURITY;
CREATE POLICY workspace_read ON account_workspaces FOR SELECT USING (
 EXISTS (SELECT 1 FROM account_workspace_memberships wm WHERE wm.workspace_id=account_workspaces.id AND wm.identity_id=neumae_actor())
);
CREATE POLICY workspace_insert ON account_workspaces FOR INSERT WITH CHECK (
 tenant_id=neumae_tenant() AND EXISTS (SELECT 1 FROM account_memberships m WHERE m.tenant_id=account_workspaces.tenant_id AND m.identity_id=neumae_actor() AND m.role IN ('owner','administrator'))
);
ALTER TABLE account_onboarding ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_onboarding FORCE ROW LEVEL SECURITY;
CREATE POLICY onboarding_self ON account_onboarding USING (identity_id=neumae_actor())
 WITH CHECK (identity_id=neumae_actor() AND tenant_id=neumae_tenant());
ALTER TABLE account_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_invitations FORCE ROW LEVEL SECURITY;
CREATE POLICY invitations_read ON account_invitations FOR SELECT USING (
 (tenant_id=neumae_tenant() AND EXISTS (SELECT 1 FROM account_memberships m WHERE m.tenant_id=account_invitations.tenant_id AND m.identity_id=neumae_actor() AND m.role IN ('owner','administrator')))
 OR (digest=current_setting('neumae.invitation',true) AND email=current_setting('neumae.email',true) AND neumae_actor() IS NOT NULL)
);
CREATE POLICY invitations_insert ON account_invitations FOR INSERT WITH CHECK (
 tenant_id=neumae_tenant() AND created_by=neumae_actor()
 AND EXISTS (SELECT 1 FROM account_memberships m WHERE m.tenant_id=account_invitations.tenant_id AND m.identity_id=neumae_actor() AND m.role IN ('owner','administrator'))
);
CREATE POLICY invitations_update ON account_invitations FOR UPDATE USING (
 (tenant_id=neumae_tenant() AND EXISTS (SELECT 1 FROM account_memberships m WHERE m.tenant_id=account_invitations.tenant_id AND m.identity_id=neumae_actor() AND m.role IN ('owner','administrator')))
 OR (digest=current_setting('neumae.invitation',true) AND email=current_setting('neumae.email',true) AND neumae_actor() IS NOT NULL)
);
ALTER TABLE account_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_audit FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_insert ON account_audit FOR INSERT WITH CHECK (actor_id=neumae_actor() AND (tenant_id IS NULL OR tenant_id=neumae_tenant()));
REVOKE ALL ON account_identities,account_login_flows,account_sessions,account_tenants,account_memberships,account_workspaces,account_workspace_memberships,account_onboarding,account_invitations,account_audit FROM PUBLIC;
GRANT SELECT,INSERT,UPDATE ON account_identities,account_sessions,account_tenants,account_memberships,account_invitations TO neumae_runtime;
GRANT SELECT,INSERT,DELETE ON account_login_flows TO neumae_runtime;
GRANT SELECT,INSERT ON account_workspaces,account_workspace_memberships,account_onboarding TO neumae_runtime;
GRANT INSERT ON account_audit TO neumae_runtime;
