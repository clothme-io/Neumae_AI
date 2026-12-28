//! Local capability adapter. No network, credentials, shell or resource creation.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Outcome {
    Validated,
    Unsupported,
}

impl Outcome {
    pub fn code(self) -> &'static str {
        match self {
            Self::Validated => "validated",
            Self::Unsupported => "adapter-failed",
        }
    }
}

pub trait RehearsalAdapter {
    fn validate(&self, provider: &str, resource: &str) -> Outcome;
}

pub struct CatalogCpuRehearsal;

impl RehearsalAdapter for CatalogCpuRehearsal {
    fn validate(&self, provider: &str, resource: &str) -> Outcome {
        if resource == "cpu" && matches!(provider, "digitalocean" | "hetzner") {
            Outcome::Validated
        } else {
            Outcome::Unsupported
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rehearsal_is_not_provider_provisioning() {
        let adapter = CatalogCpuRehearsal;
        assert_eq!(adapter.validate("hetzner", "cpu"), Outcome::Validated);
        assert_eq!(
            adapter.validate("digitalocean", "gpu"),
            Outcome::Unsupported
        );
        assert_eq!(adapter.validate("runpod", "cpu"), Outcome::Unsupported);
    }
}
