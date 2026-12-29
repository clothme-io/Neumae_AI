use super::{artifacts::CHUNK_SIZE, domain::Fault};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

pub const MAX_BYTES: i64 = 64 * 1024 * 1024;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Create {
    pub kind: String,
    pub title: String,
    pub source: String,
    pub license_note: String,
    pub previous_id: Option<Uuid>,
    pub byte_count: String,
    pub sha256: String,
}

pub fn record_kind(kind: &str) -> Result<&'static str, Fault> {
    match kind {
        "dataset" => Ok("dataset"),
        "checkpoint" | "research-artifact" => Ok("research-note"),
        _ => Err(Fault::Invalid),
    }
}

impl Create {
    pub fn validate(&self) -> Result<i64, Fault> {
        record_kind(&self.kind)?;
        let size = self.byte_count.parse::<i64>().map_err(|_| Fault::Invalid)?;
        if !(1..=MAX_BYTES).contains(&size)
            || size.to_string() != self.byte_count
            || !super::contributors::text(&self.title, 2, 80)
            || !super::contributors::text(&self.source, 3, 400)
            || !super::contributors::text(&self.license_note, 3, 400)
            || self.sha256.len() != 64
            || !self
                .sha256
                .bytes()
                .all(|b| b.is_ascii_digit() || matches!(b, b'a'..=b'f'))
        {
            return Err(Fault::Invalid);
        }
        Ok(size)
    }
}

pub fn chunk_length(size: i64, index: u32) -> Result<usize, Fault> {
    let offset = i64::from(index) * CHUNK_SIZE as i64;
    if offset >= size {
        return Err(Fault::Invalid);
    }
    Ok((size - offset).min(CHUNK_SIZE as i64) as usize)
}

#[derive(Debug, Serialize)]
pub struct Manifest {
    pub id: Uuid,
    pub kind: String,
    pub title: String,
    pub source: String,
    pub license_note: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub previous_id: Option<Uuid>,
    pub byte_count: String,
    pub sha256: String,
    pub state: String,
    pub uploaded_bytes: String,
    pub next_chunk: String,
    pub created_at: String,
}

#[derive(Serialize)]
pub struct Listing {
    pub available: bool,
    pub artifacts: Vec<Manifest>,
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn chunk_bounds() {
        assert_eq!(chunk_length(1, 0).unwrap(), 1);
        assert_eq!(chunk_length(CHUNK_SIZE as i64 + 1, 1).unwrap(), 1);
        assert!(chunk_length(1, 1).is_err());
        assert!(chunk_length(MAX_BYTES, 16).is_err());
        assert!(record_kind("public-model").is_err());
    }
}
