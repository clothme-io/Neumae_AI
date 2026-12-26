// Foundation programme domain; tenant and contributor roles are intentionally independent.
use super::domain::Fault;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct ApplicationInput {
    pub id: Uuid,
    pub disciplines: Vec<String>,
    pub primary: String,
    pub expertise: String,
    pub background: String,
    pub evidence: String,
    pub interests: String,
    pub availability: String,
    pub collaboration: String,
    pub acknowledged: bool,
    pub public_profile: bool,
}
pub fn text(value: &str, min: usize, max: usize) -> bool {
    (min..=max).contains(&value.trim().chars().count())
        && value.chars().count() <= max
        && !value
            .chars()
            .any(|c| c.is_control() && c != '\n' && c != '\t')
}
pub fn validate(input: &ApplicationInput) -> Result<(), Fault> {
    let mut unique = input.disciplines.clone();
    unique.sort();
    unique.dedup();
    if input.id.get_version_num() != 4
        || !(1..=3).contains(&unique.len())
        || unique.len() != input.disciplines.len()
        || !unique
            .iter()
            .all(|d| matches!(d.as_str(), "researcher" | "engineer" | "data-contributor"))
        || !unique.contains(&input.primary)
        || !text(&input.expertise, 3, 600)
        || !text(&input.background, 3, 600)
        || !text(&input.evidence, 0, 600)
        || !text(&input.interests, 3, 600)
        || !text(&input.availability, 3, 100)
        || !text(&input.collaboration, 3, 100)
        || !input.acknowledged
    {
        return Err(Fault::Invalid);
    }
    Ok(())
}
#[derive(Clone, Serialize)]
pub struct Application {
    pub id: Uuid,
    pub display_name: String,
    pub disciplines: Vec<String>,
    pub primary_discipline: String,
    pub expertise: String,
    pub background: String,
    pub evidence: String,
    pub interests: String,
    pub availability: String,
    pub collaboration: String,
    pub status: String,
    pub appeal_used: bool,
    pub submitted_at: String,
}
#[derive(Clone, Serialize)]
pub struct Event {
    pub action: String,
    pub message: String,
    pub created_at: String,
}
#[derive(Clone, Serialize)]
pub struct ApplicantView {
    pub application: Application,
    pub events: Vec<Event>,
}
#[derive(Clone, Serialize)]
pub struct ReviewView {
    pub application: Application,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reviewer_id: Option<Uuid>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub recommendation: Option<String>,
    pub events: Vec<Event>,
}
#[derive(Clone, Serialize)]
pub struct Profile {
    pub id: Uuid,
    pub display_name: String,
    pub disciplines: Vec<String>,
    pub primary_discipline: String,
    pub biography: String,
    pub expertise: String,
    pub level: String,
    pub founding: bool,
    pub maintainer: bool,
    pub public_profile: bool,
    pub research_authorized: bool,
    pub working_groups: Vec<String>,
}
#[derive(Clone, Serialize)]
pub struct PublicProfile {
    pub id: Uuid,
    pub display_name: String,
    pub disciplines: Vec<String>,
    pub primary_discipline: String,
    pub biography: String,
    pub expertise: String,
    pub level: String,
    pub founding: bool,
    pub maintainer: bool,
}
#[derive(Serialize)]
pub struct State {
    pub applications: Vec<ApplicantView>,
    pub profiles: Vec<Profile>,
    pub review_roles: Vec<String>,
}
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Action {
    pub action: String,
    #[serde(default)]
    pub message: String,
}
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ProfileInput {
    pub biography: String,
    pub expertise: String,
    pub public_profile: bool,
    pub working_groups: Vec<String>,
}
pub fn validate_profile(input: &ProfileInput) -> bool {
    let mut groups = input.working_groups.clone();
    groups.sort();
    groups.dedup();
    text(&input.biography, 0, 600)
        && text(&input.expertise, 0, 600)
        && groups.len() == input.working_groups.len()
        && groups.iter().all(|g| {
            matches!(
                g.as_str(),
                "research" | "engineering" | "data-knowledge" | "evaluation-safety"
            )
        })
}
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Designation {
    pub level: String,
    pub maintainer: bool,
    pub research_authorized: bool,
    pub message: String,
}
pub fn valid_designation(input: &Designation) -> bool {
    matches!(input.level.as_str(), "1" | "2" | "3" | "4" | "5") && text(&input.message, 3, 600)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn data_only_and_duplicate_discipline_rules() {
        let mut input = ApplicationInput {
            id: Uuid::new_v4(),
            disciplines: vec!["data-contributor".into()],
            primary: "data-contributor".into(),
            expertise: "Language expertise".into(),
            background: "Teaching".into(),
            evidence: "".into(),
            interests: "Data quality".into(),
            availability: "Occasional".into(),
            collaboration: "Independent".into(),
            acknowledged: true,
            public_profile: false,
        };
        assert!(validate(&input).is_ok());
        input.disciplines.push("data-contributor".into());
        assert!(validate(&input).is_err());
        input.disciplines.pop();
        input.primary = "engineer".into();
        assert!(validate(&input).is_err());
    }
}
