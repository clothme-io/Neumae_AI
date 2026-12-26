use crate::Service;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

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
