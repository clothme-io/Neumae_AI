// Foundation release governance domain; immutable candidate documentation.
use super::domain::Fault;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ProjectInput {
    pub id: Uuid,
    pub name: String,
    pub summary: String,
}
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct VersionInput {
    pub id: Uuid,
    pub version: String,
    pub card: String,
    pub license: String,
    pub intended_use: String,
    pub limitations: String,
    pub evaluation: String,
    pub artifact_name: String,
    pub artifact_format: String,
    pub artifact_sha256: String,
    pub artifact_bytes: String,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Action {
    pub action: String,
    pub reason: String,
}

pub fn valid_project(p: &ProjectInput) -> bool {
    p.id.get_version_num() == 4
        && super::contributors::text(&p.name, 2, 80)
        && p.name == p.name.trim()
        && super::contributors::text(&p.summary, 3, 600)
}
pub fn valid_version(v: &VersionInput) -> bool {
    let text = super::contributors::text;
    v.id.get_version_num() == 4
        && text(&v.version, 1, 48)
        && v.version
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'_'))
        && text(&v.card, 3, 1000)
        && text(&v.license, 3, 100)
        && !matches!(
            v.license.to_lowercase().trim(),
            "pending" | "unknown" | "none" | "tbd"
        )
        && text(&v.intended_use, 3, 600)
        && text(&v.limitations, 3, 600)
        && text(&v.evaluation, 3, 1000)
        && text(&v.artifact_name, 1, 120)
        && v.artifact_name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'_'))
        && !matches!(v.artifact_name.as_str(), "." | "..")
        && matches!(
            v.artifact_format.as_str(),
            "safetensors" | "gguf" | "manifest"
        )
        && v.artifact_sha256.len() == 64
        && v.artifact_sha256
            .bytes()
            .all(|b| b.is_ascii_digit() || matches!(b, b'a'..=b'f'))
        && v.artifact_bytes.len() <= 18
        && v.artifact_bytes.bytes().all(|b| b.is_ascii_digit())
        && !v.artifact_bytes.starts_with('0')
        && v.artifact_bytes.parse::<u64>().is_ok_and(|n| n > 0)
}

pub struct Transition<'a> {
    pub status: &'a str,
    pub owner: Uuid,
    pub reviewer: Option<Uuid>,
    pub approver: Option<Uuid>,
    pub actor: Uuid,
    pub author_grant: bool,
    pub review_grant: bool,
    pub release_grant: bool,
}
pub fn transition(t: &Transition<'_>, action: &Action) -> Result<&'static str, Fault> {
    if !super::contributors::text(&action.reason, 3, 600) {
        return Err(Fault::Invalid);
    }
    let author = t.owner == t.actor;
    let independent = !author && t.reviewer != Some(t.actor);
    match (t.status, action.action.as_str()) {
        ("draft", "submit") if author && t.author_grant => Ok("submitted"),
        ("submitted", "recommend") if !author && t.review_grant => Ok("recommended"),
        ("submitted", "reject") if !author && t.review_grant => Ok("rejected"),
        ("recommended", "approve") if independent && t.reviewer.is_some() && t.release_grant => {
            Ok("approved")
        }
        ("recommended", "reject") if independent && t.reviewer.is_some() && t.release_grant => {
            Ok("rejected")
        }
        ("approved", "publish") if independent && t.approver.is_some() && t.release_grant => {
            Ok("published")
        }
        ("published", "withdraw") if !author && t.release_grant => Ok("withdrawn"),
        _ => Err(Fault::Forbidden),
    }
}

#[derive(Serialize)]
pub struct Project {
    pub id: Uuid,
    pub owner_id: Uuid,
    pub name: String,
    pub summary: String,
}
#[derive(Serialize)]
pub struct Version {
    pub id: Uuid,
    pub model_id: Uuid,
    pub version: String,
    pub card: String,
    pub license: String,
    pub intended_use: String,
    pub limitations: String,
    pub evaluation: String,
    pub artifact_name: String,
    pub artifact_format: String,
    pub artifact_sha256: String,
    pub artifact_bytes: String,
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reviewer_id: Option<Uuid>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub approver_id: Option<Uuid>,
}
#[derive(Serialize)]
pub struct Event {
    pub version_id: Uuid,
    pub action: String,
    pub reason: String,
    pub created_at: String,
}
#[derive(Serialize)]
pub struct State {
    pub roles: Vec<String>,
    pub projects: Vec<Project>,
    pub versions: Vec<Version>,
    pub events: Vec<Event>,
}
#[derive(Serialize)]
pub struct PublicRelease {
    pub id: Uuid,
    pub model_id: Uuid,
    pub name: String,
    pub summary: String,
    pub version: String,
    pub card: String,
    pub license: String,
    pub intended_use: String,
    pub limitations: String,
    pub evaluation: String,
    pub artifact_name: String,
    pub artifact_format: String,
    pub artifact_sha256: String,
    pub artifact_bytes: String,
    pub published_at: String,
    pub artifact_available: bool,
}
