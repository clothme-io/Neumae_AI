use crate::Service;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Audience {
    Foundation,
    Cloud,
    Labs,
}
impl Audience {
    pub fn for_service(service: Service) -> Self {
        match service {
            Service::Foundation => Self::Foundation,
            Service::Cloud => Self::Cloud,
        }
    }
    pub fn name(self) -> &'static str {
        match self {
            Self::Foundation => "foundation",
            Self::Cloud => "cloud",
            Self::Labs => "labs",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Fault {
    Disabled,
    Unauthenticated,
    Forbidden,
    NotFound,
    Invalid,
    Conflict,
    Unavailable,
}
#[derive(Clone, Serialize)]
pub struct Identity {
    pub id: Uuid,
    pub display_name: String,
    pub email: String,
}
#[derive(Clone, Serialize)]
pub struct Tenant {
    pub id: Uuid,
    pub name: String,
    pub kind: String,
    pub role: String,
}
#[derive(Clone, Serialize)]
pub struct Workspace {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub product: String,
}
#[derive(Clone, Serialize)]
pub struct Membership {
    pub id: Uuid,
    pub identity_id: Uuid,
    pub role: String,
}
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CreateOrganization {
    pub id: Uuid,
    pub name: String,
    pub kind: String,
    pub workspace_id: Uuid,
    pub workspace_name: String,
}
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CreateWorkspace {
    pub id: Uuid,
    pub name: String,
    pub product: String,
}
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Rename {
    pub name: String,
}
#[derive(Clone, Serialize)]
pub struct InvitationSummary {
    pub id: Uuid,
    pub email: String,
    pub role: String,
    pub expires_at: String,
}
#[derive(Clone, Serialize)]
pub struct Session {
    pub id: Uuid,
    pub created_at: String,
    pub expires_at: String,
    pub current: bool,
}
#[derive(Clone, Serialize)]
pub struct Account {
    pub identity: Identity,
    pub tenants: Vec<Tenant>,
    pub workspaces: Vec<Workspace>,
    pub completed_paths: Vec<String>,
}
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Onboarding {
    pub path: String,
    pub workspace_name: String,
    #[serde(default)]
    pub focus: String,
    #[serde(default)]
    pub preference: String,
}
#[derive(Serialize)]
pub struct Context {
    pub tenant_id: Uuid,
    pub workspace_id: Uuid,
    pub product: String,
}
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Invite {
    pub email: String,
    pub role: String,
}
#[derive(Serialize)]
pub struct Invitation {
    pub id: Uuid,
    pub code: String,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Target {
    pub kind: &'static str,
    pub product: &'static str,
}
/// Individual account tenancy is surface-specific, not an entitlement to a product.
pub fn individual_tenant(service: Service) -> (&'static str, &'static str) {
    match service {
        Service::Foundation => ("community", "Community"),
        Service::Cloud => ("personal", "Personal"),
    }
}
pub fn target(service: Service, path: &str) -> Result<Target, Fault> {
    let (kind, product) = match (service, path) {
        (
            Service::Foundation,
            "community-member"
            | "researcher"
            | "engineer"
            | "data-contributor"
            | "evaluation-contributor",
        ) => ("community", "labs"),
        (Service::Foundation, "academic") => ("institution", "labs"),
        (Service::Cloud, "personal" | "family") => ("personal", "personal"),
        (Service::Cloud, "developer") => ("personal", "cloud"),
        (Service::Cloud, "team") => ("organization", "cloud"),
        (Service::Cloud, "enterprise") => ("institution", "enterprise"),
        _ => return Err(Fault::Invalid),
    };
    Ok(Target { kind, product })
}
/// Organization creation selects a server-owned initial product.
pub fn organization_product(service: Service, kind: &str) -> Result<&'static str, Fault> {
    match (service, kind) {
        (Service::Foundation, "organization" | "institution") => Ok("labs"),
        (Service::Cloud, "organization") => Ok("cloud"),
        (Service::Cloud, "institution") => Ok("enterprise"),
        _ => Err(Fault::Invalid),
    }
}
pub fn workspace_allowed(service: Service, kind: &str, product: &str) -> bool {
    matches!(
        (service, kind, product),
        (
            Service::Foundation,
            "community" | "organization" | "institution",
            "labs"
        ) | (Service::Cloud, "personal", "personal" | "cloud")
            | (Service::Cloud, "organization", "cloud")
            | (Service::Cloud, "institution", "cloud" | "enterprise")
    )
}
pub fn shared_tenant(kind: &str) -> bool {
    matches!(kind, "organization" | "institution")
}
pub fn name(value: &str) -> Result<&str, Fault> {
    let v = value.trim();
    if !(2..=64).contains(&v.chars().count()) || v.chars().any(char::is_control) {
        return Err(Fault::Invalid);
    }
    Ok(v)
}
pub fn manageable(role: &str) -> bool {
    matches!(role, "owner" | "administrator")
}
pub fn assignable(role: &str) -> bool {
    matches!(
        role,
        "member" | "viewer" | "developer" | "billing-administrator" | "data-steward" | "researcher"
    )
}
pub fn valid_email(value: &str) -> bool {
    value.len() <= 254
        && value
            .split_once('@')
            .is_some_and(|(a, b)| !a.is_empty() && b.contains('.') && !b.contains('@'))
        && !value.chars().any(char::is_whitespace)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn product_boundary() {
        assert_eq!(individual_tenant(Service::Foundation).0, "community");
        assert_eq!(individual_tenant(Service::Cloud).0, "personal");
        assert_eq!(
            target(Service::Foundation, "researcher").unwrap().kind,
            "community"
        );
        assert_eq!(
            target(Service::Cloud, "developer").unwrap().kind,
            "personal"
        );
        assert!(target(Service::Cloud, "researcher").is_err());
        assert!(target(Service::Foundation, "enterprise").is_err());
    }
    #[test]
    fn workspace_product_is_tenant_and_surface_scoped() {
        assert_eq!(
            organization_product(Service::Foundation, "institution"),
            Ok("labs")
        );
        assert_eq!(
            organization_product(Service::Cloud, "organization"),
            Ok("cloud")
        );
        assert!(organization_product(Service::Cloud, "personal").is_err());
        assert!(workspace_allowed(Service::Cloud, "personal", "cloud"));
        assert!(!workspace_allowed(
            Service::Cloud,
            "organization",
            "personal"
        ));
        assert!(!workspace_allowed(
            Service::Foundation,
            "institution",
            "enterprise"
        ));
        assert!(!workspace_allowed(Service::Cloud, "institution", "labs"));
    }
    #[test]
    fn unprivileged_roles_do_not_manage() {
        for role in [
            "researcher",
            "data-steward",
            "billing-administrator",
            "developer",
            "member",
            "viewer",
            "core-maintainer",
        ] {
            assert!(!manageable(role));
        }
        assert!(!assignable("owner"));
        assert!(!assignable("administrator"));
    }
}
