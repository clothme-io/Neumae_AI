// Execution requests contain resource reservations only, never code, credentials,
// user-provided image names or dataset/model paths. The sandbox provider is not live.
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Clone, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ExecutionInput {
    pub request_id: Uuid,
    pub profile: String,
    pub cpu_millis: String,
    pub memory_mib: String,
    pub disk_mib: String,
    pub gpu_count: String,
    pub wall_seconds: String,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct ExecutionRecord {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub workspace_id: Uuid,
    pub profile: String,
    pub state: String,
    pub queued_at: String,
    pub cpu_millis: String,
    pub memory_mib: String,
    pub disk_mib: String,
    pub gpu_count: String,
    pub wall_seconds: String,
    pub allocation_seconds: String,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct ExecutionEvent {
    pub state: String,
    pub happened_at: String,
}

impl ExecutionInput {
    pub fn quantities(&self) -> Option<[i32; 5]> {
        let values = [
            &self.cpu_millis,
            &self.memory_mib,
            &self.disk_mib,
            &self.gpu_count,
            &self.wall_seconds,
        ];
        let mut quantities = [0; 5];
        for (target, value) in quantities.iter_mut().zip(values) {
            let parsed = value.parse::<i32>().ok()?;
            if parsed.to_string() != *value {
                return None;
            }
            *target = parsed;
        }
        let [cpu, memory, disk, gpu, wall] = quantities;
        if self.request_id.get_version_num() != 4
            || !matches!(
                self.profile.as_str(),
                "python-base" | "pytorch-cpu" | "pytorch-cuda" | "keras-tensorflow" | "jax-cpu"
            )
            || !(250..=64000).contains(&cpu)
            || !(256..=1048576).contains(&memory)
            || !(64..=1048576).contains(&disk)
            || !(0..=8).contains(&gpu)
            || !(60..=86400).contains(&wall)
            || (self.profile == "pytorch-cuda") != (gpu > 0)
        {
            return None;
        }
        Some(quantities)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn canonical_resource_limits_and_gpu_profile() {
        let mut request = ExecutionInput {
            request_id: Uuid::new_v4(),
            profile: "python-base".into(),
            cpu_millis: "250".into(),
            memory_mib: "256".into(),
            disk_mib: "64".into(),
            gpu_count: "0".into(),
            wall_seconds: "60".into(),
        };
        assert_eq!(request.quantities(), Some([250, 256, 64, 0, 60]));
        request.cpu_millis = "0250".into();
        assert_eq!(request.quantities(), None);
        request.cpu_millis = "250".into();
        request.gpu_count = "1".into();
        assert_eq!(request.quantities(), None);
        request.profile = "pytorch-cuda".into();
        assert_eq!(request.quantities(), Some([250, 256, 64, 1, 60]));
        request.wall_seconds = "86401".into();
        assert_eq!(request.quantities(), None);
    }

    #[test]
    fn requests_cannot_include_arbitrary_code_or_images() {
        let raw = serde_json::json!({
            "request_id": Uuid::new_v4(),
            "profile": "python-base",
            "cpu_millis": "250",
            "memory_mib": "256",
            "disk_mib": "64",
            "gpu_count": "0",
            "wall_seconds": "60",
            "code": "untrusted"
        });
        assert!(serde_json::from_value::<ExecutionInput>(raw).is_err());
    }
}
