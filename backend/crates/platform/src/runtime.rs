// Shared public recipe metadata, not a scheduler or an indication of available compute.
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub device: String,
    pub python: String,
    pub libraries: Vec<String>,
    pub status: String,
    pub execution_enabled: bool,
}

pub fn profiles() -> Vec<Profile> {
    serde_json::from_str(include_str!(
        "../../../../infrastructure/runtime/profiles.json"
    ))
    .expect("validated embedded runtime profile catalog")
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn profiles_are_definitions_never_live_execution() {
        let profiles = profiles();
        assert_eq!(profiles.len(), 5);
        let mut unique = std::collections::HashSet::new();
        for p in profiles {
            assert!(unique.insert(p.id));
            assert!(!p.execution_enabled);
            assert_eq!(p.status, "definition-only");
            assert!(!p.libraries.is_empty());
        }
    }
}
