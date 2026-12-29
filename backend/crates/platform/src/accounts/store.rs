use super::domain::*;
use crate::Service;
use sha2::{Digest, Sha256};
use sqlx::{PgPool, Postgres, Row, Transaction, postgres::PgRow};
use uuid::Uuid;
type Tx<'a> = Transaction<'a, Postgres>;
mod management;

macro_rules! row {
    ($type:ty, $($field:ident),+) => {
        impl<'r> sqlx::FromRow<'r, PgRow> for $type {
            fn from_row(row: &'r PgRow) -> Result<Self, sqlx::Error> {
                Ok(Self { $($field: row.try_get(stringify!($field))?),+ })
            }
        }
    }
}
mod cloud_billing;
mod cloud_blueprints;
mod cloud_catalog;
mod cloud_deployments;
mod cloud_plans;
mod cloud_pricing;
pub(crate) use cloud_pricing::QuoteAction;
mod contributors;
mod executions;
mod lab_artifacts;
mod lab_records;
mod model_artifacts;
mod models;
mod proposals;
row!(Identity, id, display_name, email);
row!(Tenant, id, name, kind, role);
row!(Workspace, id, tenant_id, name, product);
row!(Membership, id, identity_id, role);
row!(Session, id, created_at, expires_at, current);
row!(InvitationSummary, id, email, role, expires_at);

impl From<sqlx::Error> for Fault {
    fn from(error: sqlx::Error) -> Self {
        match error {
            sqlx::Error::RowNotFound => Self::NotFound,
            sqlx::Error::Database(ref e) if e.is_unique_violation() => Self::Conflict,
            _ => Self::Unavailable,
        }
    }
}
pub fn token() -> String {
    format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple())
}
pub fn digest(value: &str) -> String {
    format!("{:x}", Sha256::digest(value.as_bytes()))
}
pub fn valid_token(value: &str) -> bool {
    value.len() == 64 && value.bytes().all(|b| b.is_ascii_hexdigit())
}

#[derive(Clone)]
pub struct Store {
    pool: PgPool,
    service: Service,
    audience: Audience,
    artifacts: Option<std::sync::Arc<dyn super::artifacts::ArtifactStorage>>,
}
pub struct Actor {
    pub identity: Identity,
    pub session_id: Uuid,
    pub strong: bool,
}
async fn setting(tx: &mut Tx<'_>, key: &str, value: &str) -> Result<(), Fault> {
    sqlx::query("SELECT set_config($1,$2,true)")
        .bind(key)
        .bind(value)
        .execute(&mut **tx)
        .await?;
    Ok(())
}
async fn actor_setting(tx: &mut Tx<'_>, id: Uuid) -> Result<(), Fault> {
    setting(tx, "neumae.actor", &id.to_string()).await
}
async fn tenant_setting(tx: &mut Tx<'_>, id: Uuid) -> Result<(), Fault> {
    setting(tx, "neumae.tenant", &id.to_string()).await
}
async fn audit(
    tx: &mut Tx<'_>,
    actor: Uuid,
    tenant: Option<Uuid>,
    action: &str,
    target: Option<Uuid>,
) -> Result<(), Fault> {
    sqlx::query(
        "INSERT INTO account_audit(id,actor_id,tenant_id,action,target_id) VALUES($1,$2,$3,$4,$5)",
    )
    .bind(Uuid::new_v4())
    .bind(actor)
    .bind(tenant)
    .bind(action)
    .bind(target)
    .execute(&mut **tx)
    .await?;
    Ok(())
}
impl Store {
    pub fn new(pool: PgPool, service: Service) -> Self {
        Self {
            pool,
            service,
            audience: Audience::for_service(service),
            artifacts: None,
        }
    }
    pub(crate) async fn for_labs(pool: PgPool) -> Result<Self, String> {
        let mut store = Self::new(pool, Service::Foundation);
        store.audience = Audience::Labs;
        // Refuse to serve Lab credentials until the audience migration is applied.
        let mut tx = store.begin().await.map_err(|_| "Labs store unavailable")?;
        sqlx::query("SELECT audience FROM account_sessions LIMIT 0")
            .execute(&mut *tx)
            .await
            .map_err(|_| "Labs session audience migration required")?;
        sqlx::query("SELECT audience FROM account_login_flows LIMIT 0")
            .execute(&mut *tx)
            .await
            .map_err(|_| "Labs login flow audience migration required")?;
        // Return no rows: this validates the latest required Foundation schema
        // using the actual restricted runtime identity, not a migration login.
        sqlx::query("SELECT revoked_at FROM lab_private_artifacts LIMIT 0")
            .execute(&mut *tx)
            .await
            .map_err(|_| "Labs artifact retention migration required")?;
        tx.commit().await.map_err(|_| "Labs store unavailable")?;
        Ok(store)
    }
    fn auth_digest(&self, value: &str) -> String {
        if self.audience == Audience::Labs {
            digest(&format!("labs:{value}"))
        } else {
            digest(value)
        }
    }
    pub(crate) fn with_artifacts(
        mut self,
        artifacts: Option<std::sync::Arc<dyn super::artifacts::ArtifactStorage>>,
    ) -> Self {
        self.artifacts = artifacts;
        self
    }
    async fn begin(&self) -> Result<Tx<'_>, Fault> {
        let mut tx = self.pool.begin().await?;
        // A wrong-service database must never serve account data, even if readiness is ignored.
        let actual: String =
            sqlx::query_scalar("SELECT service FROM neumae_platform_meta WHERE singleton")
                .fetch_one(&mut *tx)
                .await?;
        if actual != self.service.name() {
            return Err(Fault::Unavailable);
        }
        setting(&mut tx, "neumae.auth_audience", self.audience.name()).await?;
        Ok(tx)
    }
    async fn lock_identity(tx: &mut Tx<'_>, id: Uuid) -> Result<(), Fault> {
        sqlx::query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))")
            .bind(id.to_string())
            .execute(&mut **tx)
            .await?;
        Ok(())
    }
    async fn individual_tenant_id(
        tx: &mut Tx<'_>,
        id: Uuid,
        kind: &str,
    ) -> Result<Option<Uuid>, Fault> {
        Ok(
            sqlx::query_scalar("SELECT id FROM account_tenants WHERE created_by=$1 AND kind=$2")
                .bind(id)
                .bind(kind)
                .fetch_optional(&mut **tx)
                .await?,
        )
    }
    async fn create_owned_tenant(
        tx: &mut Tx<'_>,
        id: Uuid,
        kind: &str,
        name: &str,
    ) -> Result<Uuid, Fault> {
        Self::insert_owned_tenant(tx, id, Uuid::new_v4(), kind, name).await
    }
    async fn insert_owned_tenant(
        tx: &mut Tx<'_>,
        id: Uuid,
        new: Uuid,
        kind: &str,
        name: &str,
    ) -> Result<Uuid, Fault> {
        sqlx::query("INSERT INTO account_tenants(id,name,kind,created_by) VALUES($1,$2,$3,$4)")
            .bind(new)
            .bind(name)
            .bind(kind)
            .bind(id)
            .execute(&mut **tx)
            .await?;
        tenant_setting(tx, new).await?;
        sqlx::query("INSERT INTO account_memberships(id,tenant_id,identity_id,role) VALUES($1,$2,$3,'owner')")
            .bind(Uuid::new_v4()).bind(new).bind(id).execute(&mut **tx).await?;
        audit(tx, id, Some(new), "tenant.created", Some(new)).await?;
        Ok(new)
    }
    pub async fn store_flow(&self, state: &str, nonce: &str, verifier: &str) -> Result<(), Fault> {
        let mut tx = self.begin().await?;
        let hash = self.auth_digest(state);
        setting(&mut tx, "neumae.flow", &hash).await?;
        sqlx::query("INSERT INTO account_login_flows(digest,nonce,verifier) VALUES($1,$2,$3)")
            .bind(hash)
            .bind(nonce)
            .bind(verifier)
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(())
    }
    pub async fn consume_flow(&self, state: &str) -> Result<(String, String), Fault> {
        let mut tx = self.begin().await?;
        let hash = self.auth_digest(state);
        setting(&mut tx, "neumae.flow", &hash).await?;
        let flow=sqlx::query_as::<_,(String,String)>("DELETE FROM account_login_flows WHERE digest=$1 AND expires_at>now() RETURNING nonce,verifier").bind(hash).fetch_optional(&mut *tx).await?.ok_or(Fault::Unauthenticated)?;
        tx.commit().await?;
        Ok(flow)
    }
    pub async fn login(
        &self,
        issuer: &str,
        subject: &str,
        email: &str,
        display: &str,
        strong: bool,
    ) -> Result<String, Fault> {
        let mut tx = self.begin().await?;
        setting(&mut tx, "neumae.issuer", issuer).await?;
        setting(&mut tx, "neumae.subject", subject).await?;
        let id:Uuid=sqlx::query_scalar("INSERT INTO account_identities(id,issuer,subject,email,display_name) VALUES($1,$2,$3,$4,$5) ON CONFLICT(issuer,subject) DO UPDATE SET email=excluded.email,display_name=excluded.display_name RETURNING id")
          .bind(Uuid::new_v4()).bind(issuer).bind(subject).bind(email).bind(display).fetch_one(&mut *tx).await?;
        actor_setting(&mut tx, id).await?;
        // Provision the private individual tenant before issuing any product session.
        // Use the same lock as onboarding so simultaneous logins and onboarding cannot
        // create competing default tenants. This does not create a workspace or
        // confer contributor, organizational, or model access.
        Self::lock_identity(&mut tx, id).await?;
        let (kind, name) = individual_tenant(self.service);
        if Self::individual_tenant_id(&mut tx, id, kind)
            .await?
            .is_none()
        {
            Self::create_owned_tenant(&mut tx, id, kind, name).await?;
        }
        let raw = token();
        let session = Uuid::new_v4();
        sqlx::query(
            "INSERT INTO account_sessions(id,identity_id,digest,strong_auth) VALUES($1,$2,$3,$4)",
        )
        .bind(session)
        .bind(id)
        .bind(self.auth_digest(&raw))
        .bind(strong)
        .execute(&mut *tx)
        .await?;
        audit(&mut tx, id, None, "session.created", Some(session)).await?;
        tx.commit().await?;
        Ok(raw)
    }
    async fn authenticated(&self, raw: &str) -> Result<(Tx<'_>, Actor), Fault> {
        if !valid_token(raw) {
            return Err(Fault::Unauthenticated);
        }
        let mut tx = self.begin().await?;
        let hash = self.auth_digest(raw);
        setting(&mut tx, "neumae.session", &hash).await?;
        let (session_id,id,strong): (Uuid,Uuid,bool)=sqlx::query_as("SELECT id,identity_id,strong_auth FROM account_sessions WHERE digest=$1 AND revoked_at IS NULL AND expires_at>now() AND last_seen>now()-interval '30 minutes'")
         .bind(hash).fetch_optional(&mut *tx).await?.ok_or(Fault::Unauthenticated)?;
        actor_setting(&mut tx, id).await?;
        let identity =
            sqlx::query_as("SELECT id,display_name,email FROM account_identities WHERE id=$1")
                .bind(id)
                .fetch_one(&mut *tx)
                .await?;
        let updated=sqlx::query("UPDATE account_sessions SET last_seen=now() WHERE id=$1 AND revoked_at IS NULL AND expires_at>now() AND last_seen>now()-interval '30 minutes'").bind(session_id).execute(&mut *tx).await?.rows_affected();
        if updated == 0 {
            return Err(Fault::Unauthenticated);
        }
        Ok((
            tx,
            Actor {
                identity,
                session_id,
                strong,
            },
        ))
    }
    pub async fn account(&self, raw: &str) -> Result<Account, Fault> {
        let (mut tx, actor) = self.authenticated(raw).await?;
        let id = actor.identity.id;
        let tenants=sqlx::query_as("SELECT t.id,t.name,t.kind,m.role FROM account_tenants t JOIN account_memberships m ON m.tenant_id=t.id WHERE m.identity_id=$1 ORDER BY t.name,t.id").bind(id).fetch_all(&mut *tx).await?;
        let workspaces=sqlx::query_as("SELECT w.id,w.tenant_id,w.name,w.product FROM account_workspaces w JOIN account_workspace_memberships m ON m.workspace_id=w.id WHERE m.identity_id=$1 ORDER BY w.name,w.id").bind(id).fetch_all(&mut *tx).await?;
        let completed_paths = sqlx::query_scalar(
            "SELECT path FROM account_onboarding WHERE identity_id=$1 ORDER BY path",
        )
        .bind(id)
        .fetch_all(&mut *tx)
        .await?;
        tx.commit().await?;
        Ok(Account {
            identity: actor.identity,
            tenants,
            workspaces,
            completed_paths,
        })
    }
    pub async fn sessions(&self, raw: &str) -> Result<Vec<Session>, Fault> {
        let (mut tx, actor) = self.authenticated(raw).await?;
        let sessions=sqlx::query_as("SELECT id,created_at::text,expires_at::text,id=$2 AS current FROM account_sessions WHERE identity_id=$1 AND revoked_at IS NULL AND expires_at>now() AND last_seen>now()-interval '30 minutes' ORDER BY created_at DESC")
          .bind(actor.identity.id).bind(actor.session_id).fetch_all(&mut *tx).await?;
        tx.commit().await?;
        Ok(sessions)
    }
    pub async fn revoke_session(&self, raw: &str, id: Option<Uuid>) -> Result<(), Fault> {
        let (mut tx, actor) = self.authenticated(raw).await?;
        let target = id.unwrap_or(actor.session_id);
        let changed=sqlx::query("UPDATE account_sessions SET revoked_at=now() WHERE id=$1 AND identity_id=$2 AND revoked_at IS NULL").bind(target).bind(actor.identity.id).execute(&mut *tx).await?.rows_affected();
        if changed == 0 {
            return Err(Fault::NotFound);
        }
        audit(
            &mut tx,
            actor.identity.id,
            None,
            "session.revoked",
            Some(target),
        )
        .await?;
        tx.commit().await?;
        Ok(())
    }
    async fn scope(tx: &mut Tx<'_>, actor: &Actor, tenant: Uuid) -> Result<String, Fault> {
        let _: String = sqlx::query_scalar(
            "SELECT role FROM account_memberships WHERE tenant_id=$1 AND identity_id=$2",
        )
        .bind(tenant)
        .bind(actor.identity.id)
        .fetch_optional(&mut **tx)
        .await?
        .ok_or(Fault::NotFound)?;
        tenant_setting(tx, tenant).await?;
        let role: String = sqlx::query_scalar(
            "SELECT role FROM account_memberships WHERE tenant_id=$1 AND identity_id=$2 FOR SHARE",
        )
        .bind(tenant)
        .bind(actor.identity.id)
        .fetch_optional(&mut **tx)
        .await?
        .ok_or(Fault::NotFound)?;
        Ok(role)
    }
    async fn require_manager(tx: &mut Tx<'_>, actor: &Actor, tenant: Uuid) -> Result<(), Fault> {
        let role = Self::scope(tx, actor, tenant).await?;
        if !manageable(&role) || !actor.strong {
            return Err(Fault::Forbidden);
        }
        Ok(())
    }
    pub async fn complete(&self, raw: &str, request: Onboarding) -> Result<Context, Fault> {
        let destination = target(self.service, &request.path)?;
        let name = name(&request.workspace_name)?;
        if [&request.focus, &request.preference]
            .iter()
            .any(|value| value.chars().count() > 128 || value.chars().any(char::is_control))
        {
            return Err(Fault::Invalid);
        }
        let (mut tx, actor) = self.authenticated(raw).await?;
        let id = actor.identity.id;
        if self.audience == Audience::Labs {
            // Workspace initialization on this surface is for admitted contributors.
            // The same transaction owns the identity and requested discipline check.
            let admitted: bool = sqlx::query_scalar(
                "SELECT EXISTS(SELECT 1 FROM contributor_profiles WHERE identity_id=$1 AND $2=ANY(disciplines))",
            )
            .bind(id)
            .bind(&request.path)
            .fetch_one(&mut *tx)
            .await?;
            if !admitted {
                return Err(Fault::Forbidden);
            }
        }
        // Serialize onboarding across sessions for the same identity. Identity row ownership
        // and membership are checked by the database context before this advisory lock.
        Self::lock_identity(&mut tx, id).await?;
        if let Some((tenant_id,workspace_id,product))=sqlx::query_as::<_,(Uuid,Uuid,String)>("SELECT o.tenant_id,o.workspace_id,w.product FROM account_onboarding o JOIN account_workspaces w ON w.id=o.workspace_id WHERE o.identity_id=$1 AND o.path=$2").bind(id).bind(&request.path).fetch_optional(&mut *tx).await? {
            tx.commit().await?; return Ok(Context{tenant_id,workspace_id,product});
        }
        let existing = if matches!(destination.kind, "personal" | "community") {
            Self::individual_tenant_id(&mut tx, id, destination.kind).await?
        } else {
            None
        };
        let tenant_id = if let Some(tenant) = existing {
            Self::scope(&mut tx, &actor, tenant).await?;
            tenant
        } else {
            Self::create_owned_tenant(&mut tx, id, destination.kind, name).await?
        };
        let existing_workspace=sqlx::query_scalar::<_,Uuid>("SELECT id FROM account_workspaces WHERE tenant_id=$1 AND product=$2 ORDER BY id LIMIT 1").bind(tenant_id).bind(destination.product).fetch_optional(&mut *tx).await?;
        let workspace_id = if let Some(w) = existing_workspace {
            w
        } else {
            Self::insert_owned_workspace(
                &mut tx,
                id,
                tenant_id,
                Uuid::new_v4(),
                name,
                destination.product,
            )
            .await?
            .id
        };
        sqlx::query("INSERT INTO account_onboarding(identity_id,path,tenant_id,workspace_id,focus,preference) VALUES($1,$2,$3,$4,$5,$6)").bind(id).bind(&request.path).bind(tenant_id).bind(workspace_id).bind(&request.focus).bind(&request.preference).execute(&mut *tx).await?;
        audit(
            &mut tx,
            id,
            Some(tenant_id),
            "onboarding.completed",
            Some(workspace_id),
        )
        .await?;
        tx.commit().await?;
        Ok(Context {
            tenant_id,
            workspace_id,
            product: destination.product.into(),
        })
    }
    pub async fn members(&self, raw: &str, tenant: Uuid) -> Result<Vec<Membership>, Fault> {
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::require_manager(&mut tx, &actor, tenant).await?;
        let rows = sqlx::query_as(
            "SELECT id,identity_id,role FROM account_memberships WHERE tenant_id=$1 ORDER BY id",
        )
        .bind(tenant)
        .fetch_all(&mut *tx)
        .await?;
        tx.commit().await?;
        Ok(rows)
    }
    pub async fn invite(
        &self,
        raw: &str,
        tenant: Uuid,
        request: Invite,
    ) -> Result<Invitation, Fault> {
        if !valid_email(&request.email) || !assignable(&request.role) {
            return Err(Fault::Invalid);
        }
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::lock_tenant(&mut tx, tenant).await?;
        Self::require_manager(&mut tx, &actor, tenant).await?;
        let kind: String = sqlx::query_scalar("SELECT kind FROM account_tenants WHERE id=$1")
            .bind(tenant)
            .fetch_one(&mut *tx)
            .await?;
        // Personal/individual research scopes are never shared by invitation.
        if !shared_tenant(&kind) {
            return Err(Fault::Forbidden);
        }
        let code = token();
        let id = Uuid::new_v4();
        sqlx::query("INSERT INTO account_invitations(id,tenant_id,email,digest,role,created_by) VALUES($1,$2,$3,$4,$5,$6)")
         .bind(id).bind(tenant).bind(request.email.to_lowercase()).bind(digest(&code)).bind(request.role).bind(actor.identity.id).execute(&mut *tx).await?;
        audit(
            &mut tx,
            actor.identity.id,
            Some(tenant),
            "invitation.created",
            Some(id),
        )
        .await?;
        tx.commit().await?;
        Ok(Invitation { id, code })
    }
    pub async fn accept(&self, raw: &str, code: &str) -> Result<Uuid, Fault> {
        if !valid_token(code) {
            return Err(Fault::Invalid);
        }
        let (mut tx, actor) = self.authenticated(raw).await?;
        setting(&mut tx, "neumae.invitation", &digest(code)).await?;
        setting(
            &mut tx,
            "neumae.email",
            &actor.identity.email.to_lowercase(),
        )
        .await?;
        let tenant: Uuid = sqlx::query_scalar("SELECT tenant_id FROM account_invitations WHERE digest=$1 AND email=$2 AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>now()")
            .bind(digest(code)).bind(actor.identity.email.to_lowercase()).fetch_optional(&mut *tx).await?.ok_or(Fault::NotFound)?;
        Self::lock_tenant(&mut tx, tenant).await?;
        let invited:Option<(Uuid,Uuid,String)>=sqlx::query_as("SELECT id,tenant_id,role FROM account_invitations WHERE digest=$1 AND email=$2 AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>now() FOR UPDATE").bind(digest(code)).bind(actor.identity.email.to_lowercase()).fetch_optional(&mut *tx).await?;
        let (invite, tenant, role) = invited.ok_or(Fault::NotFound)?;
        tenant_setting(&mut tx, tenant).await?;
        sqlx::query("INSERT INTO account_memberships(id,tenant_id,identity_id,role) VALUES($1,$2,$3,$4) ON CONFLICT(tenant_id,identity_id) DO NOTHING").bind(Uuid::new_v4()).bind(tenant).bind(actor.identity.id).bind(role).execute(&mut *tx).await?;
        sqlx::query("UPDATE account_invitations SET consumed_at=now() WHERE id=$1")
            .bind(invite)
            .execute(&mut *tx)
            .await?;
        audit(
            &mut tx,
            actor.identity.id,
            Some(tenant),
            "invitation.accepted",
            Some(invite),
        )
        .await?;
        tx.commit().await?;
        Ok(tenant)
    }
    pub async fn revoke_invitation(&self, raw: &str, tenant: Uuid, id: Uuid) -> Result<(), Fault> {
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::lock_tenant(&mut tx, tenant).await?;
        Self::require_manager(&mut tx, &actor, tenant).await?;
        let n=sqlx::query("UPDATE account_invitations SET revoked_at=now() WHERE id=$1 AND tenant_id=$2 AND consumed_at IS NULL AND revoked_at IS NULL").bind(id).bind(tenant).execute(&mut *tx).await?.rows_affected();
        if n == 0 {
            return Err(Fault::NotFound);
        }
        audit(
            &mut tx,
            actor.identity.id,
            Some(tenant),
            "invitation.revoked",
            Some(id),
        )
        .await?;
        tx.commit().await?;
        Ok(())
    }
    pub async fn change_role(
        &self,
        raw: &str,
        tenant: Uuid,
        membership: Uuid,
        role: &str,
    ) -> Result<(), Fault> {
        if !assignable(role) {
            return Err(Fault::Invalid);
        }
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::lock_tenant(&mut tx, tenant).await?;
        Self::require_manager(&mut tx, &actor, tenant).await?;
        let n=sqlx::query("UPDATE account_memberships SET role=$1 WHERE id=$2 AND tenant_id=$3 AND role NOT IN ('owner','administrator') AND identity_id<>$4")
          .bind(role).bind(membership).bind(tenant).bind(actor.identity.id).execute(&mut *tx).await?.rows_affected();
        if n == 0 {
            return Err(Fault::NotFound);
        }
        audit(
            &mut tx,
            actor.identity.id,
            Some(tenant),
            "membership.role_changed",
            Some(membership),
        )
        .await?;
        tx.commit().await?;
        Ok(())
    }
    pub async fn grant_workspace(
        &self,
        raw: &str,
        tenant: Uuid,
        workspace: Uuid,
        identity: Uuid,
    ) -> Result<(), Fault> {
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::lock_tenant(&mut tx, tenant).await?;
        Self::require_manager(&mut tx, &actor, tenant).await?;
        // Explicit workspace grant only; no content access via membership alone.
        let accessible: bool = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM account_workspaces WHERE id=$1 AND tenant_id=$2)",
        )
        .bind(workspace)
        .bind(tenant)
        .fetch_one(&mut *tx)
        .await?;
        let member:bool=sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM account_memberships WHERE tenant_id=$1 AND identity_id=$2)").bind(tenant).bind(identity).fetch_one(&mut *tx).await?;
        if !accessible || !member {
            return Err(Fault::NotFound);
        }
        sqlx::query("INSERT INTO account_workspace_memberships(tenant_id,workspace_id,identity_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING").bind(tenant).bind(workspace).bind(identity).execute(&mut *tx).await?;
        audit(
            &mut tx,
            actor.identity.id,
            Some(tenant),
            "workspace.membership_granted",
            Some(workspace),
        )
        .await?;
        tx.commit().await?;
        Ok(())
    }
}

#[cfg(test)]
mod integration_tests {
    use super::*;
    fn input(path: &str) -> Onboarding {
        Onboarding {
            path: path.into(),
            workspace_name: "Integration workspace".into(),
            focus: "Test scope".into(),
            preference: "Test preference".into(),
        }
    }
    #[tokio::test]
    #[ignore = "requires disposable migrated PostgreSQL databases with the runtime role"]
    async fn real_database_account_and_isolation() {
        let foundation = PgPool::connect(
            &std::env::var("NEUMAE_BE02_TEST_FOUNDATION_URL").expect("disposable Foundation DB"),
        )
        .await
        .unwrap();
        let cloud = PgPool::connect(
            &std::env::var("NEUMAE_BE02_TEST_CLOUD_URL").expect("disposable Cloud DB"),
        )
        .await
        .unwrap();
        let store = Store::new(cloud.clone(), Service::Cloud);
        let other = Store::new(foundation.clone(), Service::Foundation);
        let subject_a = Uuid::new_v4().to_string();
        let subject_b = Uuid::new_v4().to_string();
        let email_b = format!("{subject_b}@example.test");
        // Simultaneous first logins must create exactly one private tenant.
        let (first, concurrent) = tokio::join!(
            store.login(
                "https://identity.example.test",
                &subject_a,
                "owner@example.test",
                "Owner",
                true
            ),
            store.login(
                "https://identity.example.test",
                &subject_a,
                "owner@example.test",
                "Owner",
                true
            ),
        );
        let first = first.unwrap();
        let concurrent = concurrent.unwrap();
        let initial = store.account(&first).await.unwrap();
        let concurrent_account = store.account(&concurrent).await.unwrap();
        assert_eq!(initial.tenants.len(), 1);
        assert_eq!(concurrent_account.tenants.len(), 1);
        assert_eq!(initial.tenants[0].id, concurrent_account.tenants[0].id);
        assert_eq!(initial.tenants[0].kind, "personal");
        assert_eq!(initial.tenants[0].role, "owner");
        assert!(initial.workspaces.is_empty());
        assert!(initial.completed_paths.is_empty());
        store.revoke_session(&concurrent, None).await.unwrap();
        let second = store
            .login(
                "https://identity.example.test",
                &subject_b,
                &email_b,
                "Member",
                false,
            )
            .await
            .unwrap();
        assert!(matches!(
            other.account(&first).await,
            Err(Fault::Unauthenticated)
        ));
        assert!(matches!(
            Store::new(cloud.clone(), Service::Foundation)
                .account(&first)
                .await,
            Err(Fault::Unavailable)
        ));
        let other_initial = store.account(&second).await.unwrap();
        assert_eq!(other_initial.tenants.len(), 1);
        assert_ne!(initial.tenants[0].id, other_initial.tenants[0].id);
        assert!(other_initial.workspaces.is_empty());
        assert!(matches!(
            store.members(&second, initial.tenants[0].id).await,
            Err(Fault::NotFound)
        ));
        let a = store.complete(&first, input("team")).await.unwrap();
        assert_ne!(a.tenant_id, initial.tenants[0].id);
        let a2 = store.complete(&first, input("team")).await.unwrap();
        assert_eq!(a.workspace_id, a2.workspace_id);
        let personal = store.complete(&first, input("personal")).await.unwrap();
        let dev = store.complete(&first, input("developer")).await.unwrap();
        assert_eq!(personal.tenant_id, initial.tenants[0].id);
        assert_eq!(personal.tenant_id, dev.tenant_id);
        assert_ne!(personal.workspace_id, dev.workspace_id);
        let b = store.complete(&second, input("team")).await.unwrap();
        assert_ne!(a.tenant_id, b.tenant_id);
        assert!(matches!(
            store.complete(&first, input("researcher")).await,
            Err(Fault::Invalid)
        ));
        assert!(matches!(
            store.members(&second, a.tenant_id).await,
            Err(Fault::NotFound)
        ));
        assert!(matches!(
            store.members(&second, b.tenant_id).await,
            Err(Fault::Forbidden)
        ));
        let first_account = store.account(&first).await.unwrap();
        assert_eq!(first_account.workspaces.len(), 3);
        assert!(
            first_account
                .workspaces
                .iter()
                .all(|w| w.tenant_id != b.tenant_id)
        );
        let second_account = store.account(&second).await.unwrap();
        let second_identity = second_account.identity.id;

        // Real runtime role has no authority without a scope, and a wrong tenant
        // setting cannot expose membership or workspace data for this actor.
        let count: i64 = sqlx::query_scalar("SELECT count(*) FROM account_workspaces")
            .fetch_one(&cloud)
            .await
            .unwrap();
        assert_eq!(count, 0);
        let mut tx = cloud.begin().await.unwrap();
        actor_setting(&mut tx, second_identity).await.unwrap();
        tenant_setting(&mut tx, a.tenant_id).await.unwrap();
        let count: i64 =
            sqlx::query_scalar("SELECT count(*) FROM account_memberships WHERE tenant_id=$1")
                .bind(a.tenant_id)
                .fetch_one(&mut *tx)
                .await
                .unwrap();
        assert_eq!(count, 0);
        let count: i64 =
            sqlx::query_scalar("SELECT count(*) FROM account_workspaces WHERE tenant_id=$1")
                .bind(a.tenant_id)
                .fetch_one(&mut *tx)
                .await
                .unwrap();
        assert_eq!(count, 0);
        tx.rollback().await.unwrap();
        assert!(matches!(
            store
                .invite(
                    &first,
                    personal.tenant_id,
                    Invite {
                        email: email_b.clone(),
                        role: "member".into()
                    }
                )
                .await,
            Err(Fault::Forbidden)
        ));
        assert!(matches!(
            store
                .invite(
                    &first,
                    a.tenant_id,
                    Invite {
                        email: email_b.clone(),
                        role: "owner".into()
                    }
                )
                .await,
            Err(Fault::Invalid)
        ));
        let invitation = store
            .invite(
                &first,
                a.tenant_id,
                Invite {
                    email: email_b.clone(),
                    role: "member".into(),
                },
            )
            .await
            .unwrap();
        assert!(matches!(
            store.accept(&first, &invitation.code).await,
            Err(Fault::NotFound)
        ));
        assert_eq!(
            store.accept(&second, &invitation.code).await.unwrap(),
            a.tenant_id
        );
        assert!(matches!(
            store.accept(&second, &invitation.code).await,
            Err(Fault::NotFound)
        ));
        assert!(
            !store
                .account(&second)
                .await
                .unwrap()
                .workspaces
                .iter()
                .any(|w| w.id == a.workspace_id)
        );
        store
            .grant_workspace(&first, a.tenant_id, a.workspace_id, second_identity)
            .await
            .unwrap();
        assert!(
            store
                .account(&second)
                .await
                .unwrap()
                .workspaces
                .iter()
                .any(|w| w.id == a.workspace_id)
        );
        let member = store
            .members(&first, a.tenant_id)
            .await
            .unwrap()
            .into_iter()
            .find(|m| m.identity_id == second_identity)
            .unwrap();
        store
            .change_role(&first, a.tenant_id, member.id, "viewer")
            .await
            .unwrap();
        assert!(matches!(
            store
                .change_role(&first, a.tenant_id, member.id, "owner")
                .await,
            Err(Fault::Invalid)
        ));
        let invitation = store
            .invite(
                &first,
                a.tenant_id,
                Invite {
                    email: email_b,
                    role: "viewer".into(),
                },
            )
            .await
            .unwrap();
        store
            .revoke_invitation(&first, a.tenant_id, invitation.id)
            .await
            .unwrap();
        assert!(matches!(
            store.accept(&second, &invitation.code).await,
            Err(Fault::NotFound)
        ));
        // BE-03: explicit creation independent of the one-time onboarding path.
        let organization = CreateOrganization {
            id: Uuid::new_v4(),
            name: "Second organization".into(),
            kind: "organization".into(),
            workspace_id: Uuid::new_v4(),
            workspace_name: "Initial project workspace".into(),
        };
        let created = store
            .create_organization(&first, organization.clone())
            .await
            .unwrap();
        let retried = store
            .create_organization(&first, organization.clone())
            .await
            .unwrap();
        assert_eq!(created.tenant_id, retried.tenant_id);
        assert_eq!(created.workspace_id, retried.workspace_id);
        assert_ne!(created.tenant_id, a.tenant_id);
        assert!(matches!(
            store
                .create_organization(&second, organization.clone())
                .await,
            Err(Fault::Conflict)
        ));
        let added = CreateWorkspace {
            id: Uuid::new_v4(),
            name: "Additional workspace".into(),
            product: "cloud".into(),
        };
        let new_workspace = store
            .create_workspace(&first, created.tenant_id, added.clone())
            .await
            .unwrap();
        assert_eq!(
            store
                .create_workspace(&first, created.tenant_id, added.clone())
                .await
                .unwrap()
                .id,
            new_workspace.id
        );
        assert!(matches!(
            store
                .create_workspace(
                    &first,
                    created.tenant_id,
                    CreateWorkspace {
                        product: "personal".into(),
                        ..added.clone()
                    }
                )
                .await,
            Err(Fault::Invalid)
        ));
        assert!(matches!(
            store
                .create_workspace(&second, created.tenant_id, added.clone())
                .await,
            Err(Fault::NotFound)
        ));
        assert!(matches!(
            store
                .create_workspace(&second, b.tenant_id, added.clone())
                .await,
            Err(Fault::Forbidden)
        ));
        let second_personal = store
            .create_workspace(
                &second,
                other_initial.tenants[0].id,
                CreateWorkspace {
                    id: Uuid::new_v4(),
                    name: "Private workspace".into(),
                    product: "personal".into(),
                },
            )
            .await
            .unwrap();
        assert!(matches!(
            store
                .workspace(&first, other_initial.tenants[0].id, second_personal.id)
                .await,
            Err(Fault::NotFound)
        ));
        assert!(matches!(
            store.workspace(&first, a.tenant_id, new_workspace.id).await,
            Err(Fault::NotFound)
        ));
        store
            .rename_tenant(
                &first,
                created.tenant_id,
                Rename {
                    name: "Renamed organization".into(),
                },
            )
            .await
            .unwrap();
        store
            .rename_workspace(
                &first,
                created.tenant_id,
                new_workspace.id,
                Rename {
                    name: "Renamed workspace".into(),
                },
            )
            .await
            .unwrap();
        assert_eq!(
            store
                .workspace(&first, created.tenant_id, new_workspace.id)
                .await
                .unwrap()
                .name,
            "Renamed workspace"
        );
        assert!(
            store
                .account(&first)
                .await
                .unwrap()
                .tenants
                .iter()
                .any(|t| t.id == created.tenant_id && t.name == "Renamed organization")
        );
        assert!(matches!(
            store
                .rename_workspace(
                    &second,
                    created.tenant_id,
                    new_workspace.id,
                    Rename {
                        name: "Denied".into()
                    }
                )
                .await,
            Err(Fault::NotFound)
        ));
        // Revocation is immediate even while the invited identity retains a session.
        store
            .revoke_workspace(&first, a.tenant_id, a.workspace_id, second_identity)
            .await
            .unwrap();
        assert!(matches!(
            store.workspace(&second, a.tenant_id, a.workspace_id).await,
            Err(Fault::NotFound)
        ));
        assert!(
            store
                .account(&second)
                .await
                .unwrap()
                .tenants
                .iter()
                .any(|t| t.id == a.tenant_id)
        );
        store
            .grant_workspace(&first, a.tenant_id, a.workspace_id, second_identity)
            .await
            .unwrap();
        let replacement_invite = store
            .invite(
                &first,
                a.tenant_id,
                Invite {
                    email: format!("{subject_b}@example.test"),
                    role: "member".into(),
                },
            )
            .await
            .unwrap();
        assert!(
            store
                .invitations(&first, a.tenant_id)
                .await
                .unwrap()
                .iter()
                .any(|i| i.id == replacement_invite.id)
        );
        let owner = store
            .members(&first, a.tenant_id)
            .await
            .unwrap()
            .into_iter()
            .find(|m| m.role == "owner")
            .unwrap();
        assert!(matches!(
            store.remove_member(&first, a.tenant_id, owner.id).await,
            Err(Fault::NotFound)
        ));
        store
            .remove_member(&first, a.tenant_id, member.id)
            .await
            .unwrap();
        assert!(matches!(
            store.workspace(&second, a.tenant_id, a.workspace_id).await,
            Err(Fault::NotFound)
        ));
        assert!(matches!(
            store.accept(&second, &replacement_invite.code).await,
            Err(Fault::NotFound)
        ));
        assert!(
            !store
                .account(&second)
                .await
                .unwrap()
                .tenants
                .iter()
                .any(|t| t.id == a.tenant_id)
        );
        assert!(
            store
                .invitations(&first, a.tenant_id)
                .await
                .unwrap()
                .is_empty()
        );
        // The reused pooled connection must still default-deny without actor context.
        let count: i64 = sqlx::query_scalar("SELECT count(*) FROM account_workspaces")
            .fetch_one(&cloud)
            .await
            .unwrap();
        assert_eq!(count, 0);
        let self_session = store
            .sessions(&second)
            .await
            .unwrap()
            .into_iter()
            .find(|s| s.current)
            .unwrap();
        assert!(matches!(
            store.revoke_session(&first, Some(self_session.id)).await,
            Err(Fault::NotFound)
        ));
        store.revoke_session(&second, None).await.unwrap();
        assert!(matches!(
            store.account(&second).await,
            Err(Fault::Unauthenticated)
        ));
        let session = other
            .login(
                "https://identity.example.test",
                &subject_a,
                "owner@example.test",
                "Owner",
                false,
            )
            .await
            .unwrap();
        let labs = Store::for_labs(foundation.clone()).await.unwrap();
        let lab_session = labs
            .login(
                "https://identity.example.test",
                &subject_a,
                "owner@example.test",
                "Owner",
                false,
            )
            .await
            .unwrap();
        assert_eq!(
            labs.account(&lab_session).await.unwrap().identity.id,
            other.account(&session).await.unwrap().identity.id
        );
        assert!(matches!(
            labs.account(&session).await,
            Err(Fault::Unauthenticated)
        ));
        assert!(matches!(
            other.account(&lab_session).await,
            Err(Fault::Unauthenticated)
        ));
        assert!(matches!(
            labs.complete(&lab_session, input("researcher")).await,
            Err(Fault::Forbidden)
        ));
        let foundation_session_id = other.sessions(&session).await.unwrap()[0].id;
        let labs_session_id = labs.sessions(&lab_session).await.unwrap()[0].id;
        assert_ne!(foundation_session_id, labs_session_id);
        assert_eq!(labs.sessions(&lab_session).await.unwrap().len(), 1);
        assert_eq!(other.sessions(&session).await.unwrap().len(), 1);
        assert!(matches!(
            labs.revoke_session(&lab_session, Some(foundation_session_id))
                .await,
            Err(Fault::NotFound)
        ));
        assert!(matches!(
            other.revoke_session(&session, Some(labs_session_id)).await,
            Err(Fault::NotFound)
        ));
        let flow = Uuid::new_v4().to_string();
        other.store_flow(&flow, "nonce", "verifier").await.unwrap();
        assert!(matches!(
            labs.consume_flow(&flow).await,
            Err(Fault::Unauthenticated)
        ));
        assert!(other.consume_flow(&flow).await.is_ok());
        labs.store_flow(&flow, "nonce", "verifier").await.unwrap();
        assert!(matches!(
            other.consume_flow(&flow).await,
            Err(Fault::Unauthenticated)
        ));
        assert!(labs.consume_flow(&flow).await.is_ok());
        assert!(matches!(
            labs.consume_flow(&flow).await,
            Err(Fault::Unauthenticated)
        ));
        labs.revoke_session(&lab_session, None).await.unwrap();
        assert!(other.account(&session).await.is_ok());
        let foundation_initial = other.account(&session).await.unwrap();
        assert_eq!(foundation_initial.tenants.len(), 1);
        assert_eq!(foundation_initial.tenants[0].kind, "community");
        assert_eq!(foundation_initial.tenants[0].role, "owner");
        assert_ne!(foundation_initial.tenants[0].id, initial.tenants[0].id);
        assert!(foundation_initial.workspaces.is_empty());
        assert!(foundation_initial.completed_paths.is_empty());
        let research = other.complete(&session, input("researcher")).await.unwrap();
        assert_eq!(research.tenant_id, foundation_initial.tenants[0].id);
        assert_eq!(research.product, "labs");
        assert_eq!(other.account(&session).await.unwrap().workspaces.len(), 1);
        assert!(matches!(
            store.account(&session).await,
            Err(Fault::Unauthenticated)
        ));
    }
}
