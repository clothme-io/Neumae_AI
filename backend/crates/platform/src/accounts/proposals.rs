// Pure governance domain. No integration, model release or compute operation is implied.
use super::domain::Fault;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Document {
    pub title: String,
    pub problem: String,
    pub solution: String,
    pub rationale: String,
    pub benefits: String,
    pub alternatives: String,
    pub compatibility: String,
    pub safety: String,
    pub resources: String,
    pub methodology: String,
    pub rights: String,
    pub limitations: String,
}
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Create {
    pub tenant_id: Uuid,
    pub workspace_id: Uuid,
    pub category: String,
    pub visibility: String,
    pub document: Document,
    pub baseline_version_id: Option<Uuid>,
}
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Revise {
    pub expected_revision: String,
    pub expected_stage: String,
    pub document: Document,
    pub baseline_version_id: Option<Uuid>,
}
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Action {
    pub expected_revision: String,
    pub expected_stage: String,
    pub action: String,
    pub reason: String,
    pub checks: Vec<String>,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CommentInput {
    pub expected_revision: String,
    pub body: String,
}
pub const CHECKS: [&str; 4] = [
    "methodology-and-comparison",
    "reproducibility-and-limitations",
    "compatibility-and-regression-risks",
    "rights-privacy-and-safety",
];

pub fn validate_document(d: &Document) -> Result<String, Fault> {
    let text = super::contributors::text;
    if !text(&d.title, 3, 120)
        || [
            &d.problem,
            &d.solution,
            &d.rationale,
            &d.benefits,
            &d.alternatives,
            &d.compatibility,
            &d.safety,
            &d.resources,
            &d.methodology,
            &d.rights,
            &d.limitations,
        ]
        .iter()
        .any(|v| !text(v, 3, 900))
    {
        return Err(Fault::Invalid);
    }
    let value = serde_json::to_string(d).map_err(|_| Fault::Invalid)?;
    if value.len() > 13000 {
        return Err(Fault::Invalid);
    }
    Ok(value)
}
pub fn valid_category(category: &str) -> bool {
    matches!(
        category,
        "standards" | "research" | "implementation" | "security" | "governance" | "informational"
    )
}
pub fn active(stage: &str) -> bool {
    !matches!(
        stage,
        "draft" | "withdrawn" | "rejected" | "technical-recommendation"
    )
}
pub fn check_expected(
    revision: i32,
    stage: &str,
    expected_revision: &str,
    expected_stage: &str,
) -> Result<(), Fault> {
    if revision.to_string() != expected_revision || stage != expected_stage {
        return Err(Fault::Conflict);
    }
    Ok(())
}
pub struct Transition<'a> {
    pub stage: &'a str,
    pub category: &'a str,
    pub author: bool,
    pub assigned: bool,
    pub reviewer_grant: bool,
    pub assigned_any: bool,
    pub excluded: bool,
}
pub fn transition(t: &Transition<'_>, action: &Action) -> Result<String, Fault> {
    if !super::contributors::text(&action.reason, 3, 600) {
        return Err(Fault::Invalid);
    }
    if action.action != "recommend" && !action.checks.is_empty() {
        return Err(Fault::Invalid);
    }
    let reviewer = t.assigned && t.reviewer_grant && !t.author;
    let stage = match (t.stage, action.action.as_str()) {
        ("draft", "submit") if t.author => "technical-triage",
        (s, "claim")
            if active(s) && t.reviewer_grant && !t.author && !t.assigned_any && !t.excluded =>
        {
            s
        }
        (s, "recuse") if active(s) && reviewer => s,
        ("technical-triage", "discussion") if reviewer => "community-discussion",
        ("community-discussion", "exploration") if reviewer => "accepted-for-exploration",
        ("accepted-for-exploration", "implement") if reviewer => {
            "implementation-or-experimentation"
        }
        ("implementation-or-experimentation", "validate") if reviewer => "independent-validation",
        // No trusted experiment records exist yet; a concept assessment is not empirical validation.
        ("independent-validation", "recommend")
            if reviewer && !matches!(t.category, "research" | "implementation") =>
        {
            if action.checks.len() != CHECKS.len()
                || !CHECKS.iter().all(|c| action.checks.iter().any(|x| x == c))
            {
                return Err(Fault::Invalid);
            }
            "technical-recommendation"
        }
        (s, "request-changes")
            if active(s) && !matches!(s, "changes-requested" | "deferred") && reviewer =>
        {
            "changes-requested"
        }
        (s, "defer") if active(s) && !matches!(s, "changes-requested" | "deferred") && reviewer => {
            "deferred"
        }
        (s, "reject") if active(s) && reviewer => "rejected",
        (s, "withdraw") if s == "draft" || active(s) => {
            if !t.author {
                return Err(Fault::Forbidden);
            }
            "withdrawn"
        }
        _ => return Err(Fault::Forbidden),
    };
    Ok(stage.into())
}
#[derive(Debug, Serialize)]
pub struct Summary {
    pub id: Uuid,
    pub title: String,
    pub category: String,
    pub visibility: String,
    pub stage: String,
    pub revision: String,
    pub created_at: String,
}
#[derive(Debug, Serialize)]
pub struct QueueItem {
    pub id: Uuid,
    pub category: String,
    pub visibility: String,
    pub stage: String,
    pub revision: String,
}
#[derive(Debug, Serialize)]
pub struct Revision {
    pub revision: String,
    pub document: Document,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub baseline_version_id: Option<Uuid>,
    pub created_at: String,
}
#[derive(Debug, Serialize)]
pub struct Event {
    pub revision: String,
    pub action: String,
    pub stage: String,
    pub reason: String,
    pub checks: Vec<String>,
    pub created_at: String,
}
#[derive(Debug, Serialize)]
pub struct Comment {
    pub id: Uuid,
    pub revision: String,
    pub body: String,
    pub created_at: String,
    pub own: bool,
}
#[derive(Debug, Serialize)]
pub struct Detail {
    pub summary: Summary,
    pub revisions: Vec<Revision>,
    pub events: Vec<Event>,
    pub comments: Vec<Comment>,
    pub is_author: bool,
    pub is_reviewer: bool,
}
