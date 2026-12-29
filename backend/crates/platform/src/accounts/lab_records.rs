// Pure domain for bounded, private dataset samples and research notes.
use super::domain::Fault;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

pub const MAX_BYTES: usize = 8192;
pub const MAX_RECORDS: i64 = 50;
pub const MAX_VERSIONS: i32 = 20;
pub const MAX_WORKSPACE_VERSIONS: i64 = 200;

pub fn kind(value: &str) -> Result<(), Fault> {
    if matches!(value, "dataset" | "research-note") {
        Ok(())
    } else {
        Err(Fault::NotFound)
    }
}

#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Create {
    pub request_id: Uuid,
    pub title: String,
    pub source: String,
    pub content: String,
}

#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Append {
    pub request_id: Uuid,
    pub expected_version: String,
    pub source: String,
    pub content: String,
}

pub fn validate(request_id: Uuid, source: &str, content: &str) -> Result<(), Fault> {
    if request_id.get_version_num() != 4
        || !super::contributors::text(source, 3, 400)
        || content.is_empty()
        || content.len() > MAX_BYTES
        || content
            .chars()
            .any(|c| c.is_control() && !matches!(c, '\n' | '\r' | '\t'))
    {
        return Err(Fault::Invalid);
    }
    Ok(())
}

pub fn expected(value: &str) -> Result<i32, Fault> {
    let number = value.parse::<i32>().map_err(|_| Fault::Invalid)?;
    if !(1..=MAX_VERSIONS).contains(&number) || number.to_string() != value {
        return Err(Fault::Invalid);
    }
    Ok(number)
}

#[derive(Debug, Serialize)]
pub struct Summary {
    pub id: Uuid,
    pub title: String,
    pub latest_version: String,
    pub created_at: String,
}

#[derive(Debug, Serialize)]
pub struct Listing {
    pub can_write: bool,
    pub records: Vec<Summary>,
}

#[derive(Debug, Serialize)]
pub struct Version {
    pub id: Uuid,
    pub version_number: String,
    pub source: String,
    pub sha256: String,
    pub byte_count: String,
    pub created_at: String,
}

#[derive(Debug, Serialize)]
pub struct Detail {
    pub summary: Summary,
    pub versions: Vec<Version>,
    pub can_write: bool,
}

#[derive(Debug, Serialize)]
pub struct Content {
    pub version: Version,
    pub content: String,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pilot_document_limits() {
        let id = Uuid::new_v4();
        assert!(validate(id, "Licensed sample", &"x".repeat(MAX_BYTES)).is_ok());
        assert!(validate(id, "Licensed sample", &"é".repeat(MAX_BYTES)).is_err());
        assert!(validate(id, "Licensed sample", "a\0b").is_err());
        assert!(validate(id, "", "sample").is_err());
        assert!(expected("01").is_err());
        assert!(expected("21").is_err());
        assert!(kind("executable").is_err());
    }
}
