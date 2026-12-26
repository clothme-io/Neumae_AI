-- Management remains tenant scoped. The API additionally requires verified strong
-- authentication on shared tenant operations. Runtime does not own these tables.
CREATE POLICY identities_tenant_manager_read ON account_identities FOR SELECT USING (
  neumae_tenant() IS NOT NULL AND EXISTS (
    SELECT 1 FROM account_memberships target
    JOIN account_memberships manager ON manager.tenant_id=target.tenant_id
    WHERE target.identity_id=account_identities.id AND target.tenant_id=neumae_tenant()
      AND manager.identity_id=neumae_actor() AND manager.role IN ('owner','administrator')
  )
);
CREATE POLICY workspace_update ON account_workspaces FOR UPDATE USING (
  tenant_id=neumae_tenant() AND EXISTS (
    SELECT 1 FROM account_memberships m WHERE m.tenant_id=account_workspaces.tenant_id
      AND m.identity_id=neumae_actor() AND m.role IN ('owner','administrator')
  )
) WITH CHECK (tenant_id=neumae_tenant());
CREATE FUNCTION neumae_is_manager(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS (SELECT 1 FROM public.account_memberships WHERE tenant_id=target
   AND identity_id=public.neumae_actor() AND role IN ('owner','administrator'))
$$;
REVOKE ALL ON FUNCTION neumae_is_manager(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION neumae_is_manager(uuid) TO neumae_runtime;
CREATE POLICY membership_delete ON account_memberships FOR DELETE USING (
  tenant_id=neumae_tenant() AND identity_id<>neumae_actor() AND role NOT IN ('owner','administrator')
  AND neumae_is_manager(tenant_id)
);

CREATE POLICY workspace_membership_delete ON account_workspace_memberships FOR DELETE USING (
  tenant_id=neumae_tenant() AND identity_id<>neumae_actor() AND neumae_is_manager(tenant_id)
  AND EXISTS (SELECT 1 FROM account_memberships m WHERE m.tenant_id=account_workspace_memberships.tenant_id
    AND m.identity_id=account_workspace_memberships.identity_id AND m.role NOT IN ('owner','administrator'))
);
GRANT UPDATE(name) ON account_workspaces TO neumae_runtime;
GRANT DELETE ON account_memberships,account_workspace_memberships TO neumae_runtime;
