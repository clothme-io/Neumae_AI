// Explicit post-onboarding account, tenant and workspace operations.
use super::*;

impl Store {
    pub(super) async fn lock_tenant(tx: &mut Tx<'_>, tenant: Uuid) -> Result<(), Fault> {
        // A distinct namespace avoids colliding with the identity-level onboarding lock.
        sqlx::query("SELECT pg_advisory_xact_lock(hashtextextended($1,1))")
            .bind(tenant.to_string())
            .execute(&mut **tx)
            .await?;
        Ok(())
    }

    pub(super) async fn insert_owned_workspace(
        tx: &mut Tx<'_>,
        actor: Uuid,
        tenant: Uuid,
        id: Uuid,
        name: &str,
        product: &str,
    ) -> Result<Workspace, Fault> {
        sqlx::query(
            "INSERT INTO account_workspaces(id,tenant_id,name,product) VALUES($1,$2,$3,$4)",
        )
        .bind(id)
        .bind(tenant)
        .bind(name)
        .bind(product)
        .execute(&mut **tx)
        .await?;
        sqlx::query("INSERT INTO account_workspace_memberships(tenant_id,workspace_id,identity_id) VALUES($1,$2,$3)")
            .bind(tenant).bind(id).bind(actor).execute(&mut **tx).await?;
        audit(tx, actor, Some(tenant), "workspace.created", Some(id)).await?;
        Ok(Workspace {
            id,
            tenant_id: tenant,
            name: name.into(),
            product: product.into(),
        })
    }

    async fn workspace_in_scope(
        tx: &mut Tx<'_>,
        tenant: Uuid,
        workspace: Uuid,
    ) -> Result<Workspace, Fault> {
        sqlx::query_as(
            "SELECT id,tenant_id,name,product FROM account_workspaces WHERE tenant_id=$1 AND id=$2",
        )
        .bind(tenant)
        .bind(workspace)
        .fetch_optional(&mut **tx)
        .await?
        .ok_or(Fault::NotFound)
    }

    async fn manage_tenant(tx: &mut Tx<'_>, actor: &Actor, tenant: Uuid) -> Result<String, Fault> {
        // All shared administration requires strong auth. A verified individual
        // may manage their own private scope without an MFA step-up.
        let role = Self::scope(tx, actor, tenant).await?;
        let kind: String = sqlx::query_scalar("SELECT kind FROM account_tenants WHERE id=$1")
            .bind(tenant)
            .fetch_one(&mut **tx)
            .await?;
        if !manageable(&role) || (shared_tenant(&kind) && !actor.strong) {
            return Err(Fault::Forbidden);
        }
        Ok(kind)
    }

    pub async fn create_organization(
        &self,
        raw: &str,
        input: CreateOrganization,
    ) -> Result<Context, Fault> {
        let tenant_name = name(&input.name)?;
        let workspace_name = name(&input.workspace_name)?;
        let product = organization_product(self.service, &input.kind)?;
        if input.id.get_version_num() != 4 || input.workspace_id.get_version_num() != 4 {
            return Err(Fault::Invalid);
        }
        let (mut tx, actor) = self.authenticated(raw).await?;
        let actor_id = actor.identity.id;
        Self::lock_identity(&mut tx, actor_id).await?;
        // Client-generated random IDs are creation idempotency keys, never authority.
        // Only an existing owner-created tenant with the exact submitted initial workspace
        // is an accepted retry. An unrelated or different existing ID is a conflict.
        let existing: Option<(String, String)> =
            sqlx::query_as("SELECT name,kind FROM account_tenants WHERE id=$1 AND created_by=$2")
                .bind(input.id)
                .bind(actor_id)
                .fetch_optional(&mut *tx)
                .await?;
        if let Some((existing_name, kind)) = existing {
            let role = Self::scope(&mut tx, &actor, input.id).await?;
            let workspace = Self::workspace_in_scope(&mut tx, input.id, input.workspace_id).await?;
            if role != "owner"
                || existing_name != tenant_name
                || kind != input.kind
                || workspace.name != workspace_name
                || workspace.product != product
            {
                return Err(Fault::Conflict);
            }
        } else {
            Self::insert_owned_tenant(&mut tx, actor_id, input.id, &input.kind, tenant_name)
                .await?;
            Self::insert_owned_workspace(
                &mut tx,
                actor_id,
                input.id,
                input.workspace_id,
                workspace_name,
                product,
            )
            .await?;
        }
        tx.commit().await?;
        Ok(Context {
            tenant_id: input.id,
            workspace_id: input.workspace_id,
            product: product.into(),
        })
    }

    pub async fn create_workspace(
        &self,
        raw: &str,
        tenant: Uuid,
        input: CreateWorkspace,
    ) -> Result<Workspace, Fault> {
        let workspace_name = name(&input.name)?;
        if input.id.get_version_num() != 4 {
            return Err(Fault::Invalid);
        }
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::lock_tenant(&mut tx, tenant).await?;
        let kind = Self::manage_tenant(&mut tx, &actor, tenant).await?;
        if !workspace_allowed(self.service, &kind, &input.product) {
            return Err(Fault::Invalid);
        }
        let workspace = match Self::workspace_in_scope(&mut tx, tenant, input.id).await {
            Ok(existing)
                if existing.name == workspace_name && existing.product == input.product =>
            {
                existing
            }
            Ok(_) => return Err(Fault::Conflict),
            Err(Fault::NotFound) => {
                Self::insert_owned_workspace(
                    &mut tx,
                    actor.identity.id,
                    tenant,
                    input.id,
                    workspace_name,
                    &input.product,
                )
                .await?
            }
            Err(e) => return Err(e),
        };
        tx.commit().await?;
        Ok(workspace)
    }

    pub async fn workspace(
        &self,
        raw: &str,
        tenant: Uuid,
        workspace: Uuid,
    ) -> Result<Workspace, Fault> {
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::scope(&mut tx, &actor, tenant).await?;
        let result = Self::workspace_in_scope(&mut tx, tenant, workspace).await?;
        tx.commit().await?;
        Ok(result)
    }

    pub async fn rename_tenant(&self, raw: &str, tenant: Uuid, input: Rename) -> Result<(), Fault> {
        let new_name = name(&input.name)?;
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::lock_tenant(&mut tx, tenant).await?;
        Self::manage_tenant(&mut tx, &actor, tenant).await?;
        let n = sqlx::query("UPDATE account_tenants SET name=$1 WHERE id=$2")
            .bind(new_name)
            .bind(tenant)
            .execute(&mut *tx)
            .await?
            .rows_affected();
        if n != 1 {
            return Err(Fault::NotFound);
        }
        audit(
            &mut tx,
            actor.identity.id,
            Some(tenant),
            "tenant.renamed",
            Some(tenant),
        )
        .await?;
        tx.commit().await?;
        Ok(())
    }

    pub async fn rename_workspace(
        &self,
        raw: &str,
        tenant: Uuid,
        workspace: Uuid,
        input: Rename,
    ) -> Result<(), Fault> {
        let new_name = name(&input.name)?;
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::lock_tenant(&mut tx, tenant).await?;
        Self::manage_tenant(&mut tx, &actor, tenant).await?;
        Self::workspace_in_scope(&mut tx, tenant, workspace).await?;
        let n = sqlx::query("UPDATE account_workspaces SET name=$1 WHERE id=$2 AND tenant_id=$3")
            .bind(new_name)
            .bind(workspace)
            .bind(tenant)
            .execute(&mut *tx)
            .await?
            .rows_affected();
        if n != 1 {
            return Err(Fault::NotFound);
        }
        audit(
            &mut tx,
            actor.identity.id,
            Some(tenant),
            "workspace.renamed",
            Some(workspace),
        )
        .await?;
        tx.commit().await?;
        Ok(())
    }

    pub async fn invitations(
        &self,
        raw: &str,
        tenant: Uuid,
    ) -> Result<Vec<InvitationSummary>, Fault> {
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::require_manager(&mut tx, &actor, tenant).await?;
        let rows = sqlx::query_as("SELECT id,email,role,expires_at::text FROM account_invitations WHERE tenant_id=$1 AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>now() ORDER BY expires_at,id")
            .bind(tenant).fetch_all(&mut *tx).await?;
        tx.commit().await?;
        Ok(rows)
    }

    pub async fn remove_member(
        &self,
        raw: &str,
        tenant: Uuid,
        membership: Uuid,
    ) -> Result<(), Fault> {
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::lock_tenant(&mut tx, tenant).await?;
        Self::require_manager(&mut tx, &actor, tenant).await?;
        // No owner/administrator removal or self-removal from a management operation.
        // Existing grants and initial onboarding references cascade with membership.
        let email: String = sqlx::query_scalar("SELECT i.email FROM account_memberships m JOIN account_identities i ON i.id=m.identity_id WHERE m.tenant_id=$1 AND m.id=$2 AND m.role NOT IN ('owner','administrator') AND m.identity_id<>$3")
            .bind(tenant).bind(membership).bind(actor.identity.id).fetch_optional(&mut *tx).await?.ok_or(Fault::NotFound)?;
        sqlx::query("UPDATE account_invitations SET revoked_at=now() WHERE tenant_id=$1 AND email=$2 AND consumed_at IS NULL AND revoked_at IS NULL")
            .bind(tenant).bind(email.to_lowercase()).execute(&mut *tx).await?;
        let n = sqlx::query("DELETE FROM account_memberships WHERE tenant_id=$1 AND id=$2 AND role NOT IN ('owner','administrator') AND identity_id<>$3")
            .bind(tenant).bind(membership).bind(actor.identity.id).execute(&mut *tx).await?.rows_affected();
        if n != 1 {
            return Err(Fault::NotFound);
        }
        audit(
            &mut tx,
            actor.identity.id,
            Some(tenant),
            "membership.removed",
            Some(membership),
        )
        .await?;
        tx.commit().await?;
        Ok(())
    }

    pub async fn revoke_workspace(
        &self,
        raw: &str,
        tenant: Uuid,
        workspace: Uuid,
        identity: Uuid,
    ) -> Result<(), Fault> {
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::lock_tenant(&mut tx, tenant).await?;
        Self::require_manager(&mut tx, &actor, tenant).await?;
        Self::workspace_in_scope(&mut tx, tenant, workspace).await?;
        let n = sqlx::query("DELETE FROM account_workspace_memberships wm USING account_memberships m WHERE wm.tenant_id=$1 AND wm.workspace_id=$2 AND wm.identity_id=$3 AND m.tenant_id=wm.tenant_id AND m.identity_id=wm.identity_id AND m.role NOT IN ('owner','administrator') AND wm.identity_id<>$4")
            .bind(tenant).bind(workspace).bind(identity).bind(actor.identity.id).execute(&mut *tx).await?.rows_affected();
        if n != 1 {
            return Err(Fault::NotFound);
        }
        audit(
            &mut tx,
            actor.identity.id,
            Some(tenant),
            "workspace.membership_revoked",
            Some(workspace),
        )
        .await?;
        tx.commit().await?;
        Ok(())
    }
}
