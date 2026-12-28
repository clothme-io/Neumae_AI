// Operator-only disposable fixture adapter. Standard containers are not
// approved for hostile code; no user scripts, secrets, networks or datasets.
use super::Lease;
use async_trait::async_trait;
use std::{process::Stdio, time::Duration};
use tokio::process::Command;

const ISOLATION: &str = "import os,pathlib,time; p=pathlib.Path('/workspace/marker'); assert not p.exists(); p.write_text(os.environ['EXECUTION_ID']); assert os.getuid()==10001; assert set(os.listdir('/sys/class/net'))=={'lo'}; assert not pathlib.Path('/var/run/docker.sock').exists(); time.sleep(3); assert p.read_text()==os.environ['EXECUTION_ID']";
const FAILURE: &str = "import time; time.sleep(1); raise SystemExit(17)";
const OOM: &str = "import time; time.sleep(1); x=bytearray(450*1024*1024); x[::4096]=b'x'*(len(x)//4096); raise AssertionError('memory limit not enforced')";
const WAIT: &str = "import time; time.sleep(120)";

#[derive(Debug, PartialEq, Eq)]
pub(super) enum Status {
    Running,
    Exited { code: i32, oom: bool },
}

#[async_trait]
pub(super) trait Provider: Send + Sync {
    async fn create(&self, lease: &Lease) -> Result<String, &'static str>;
    async fn start(&self, sandbox: &str) -> Result<(), &'static str>;
    async fn status(&self, sandbox: &str) -> Result<Status, &'static str>;
    async fn destroy(&self, sandbox: &str) -> Result<(), &'static str>;
}

pub(super) struct DockerFixtures;

fn image(profile: &str) -> Result<&'static str, &'static str> {
    match profile {
        "python-base" => Ok("neumae-python-base:ci"),
        "pytorch-cpu" => Ok("neumae-pytorch-cpu:ci"),
        "keras-tensorflow" => Ok("neumae-keras-tensorflow:ci"),
        "jax-cpu" => Ok("neumae-jax-cpu:ci"),
        _ => Err("fixture profile unavailable"),
    }
}

fn code(fixture: &str) -> Result<&'static str, &'static str> {
    match fixture {
        "isolation" => Ok(ISOLATION),
        "failure" => Ok(FAILURE),
        "oom" => Ok(OOM),
        "wait" => Ok(WAIT),
        _ => Err("fixture not allowed"),
    }
}

fn valid_id(id: &str) -> bool {
    id.len() == 64 && id.bytes().all(|c| c.is_ascii_hexdigit())
}

fn create_args(lease: &Lease, image_id: &str) -> Result<Vec<String>, &'static str> {
    let _ = image(&lease.profile)?;
    let script = code(&lease.fixture)?;
    if !valid_id(image_id)
        || lease.gpu_count != "0"
        || lease.disk_mib < 64
        || lease.memory_mib < 256
        || lease.cpu_millis < 250
    {
        return Err("invalid fixture resources");
    }
    // The identity and resources originate only from the fenced database lease.
    // Allocate separate tempfs and cap their total size to the requested scratch.
    let name = format!("neumae-fixture-{}", lease.id.simple());
    let memory = format!("{}m", lease.memory_mib);
    let cpu = format!("{}.{:03}", lease.cpu_millis / 1000, lease.cpu_millis % 1000);
    let work = format!(
        "/workspace:rw,noexec,nosuid,nodev,size={}m,uid=10001,gid=10001,mode=0700",
        lease.disk_mib - 16
    );
    let args = vec![
        "create".into(),
        "--pull=never".into(),
        "--name".into(),
        name,
        "--label".into(),
        format!("neumae.execution={}", lease.id),
        "--user".into(),
        "10001:10001".into(),
        "--read-only".into(),
        "--network".into(),
        "none".into(),
        "--ipc".into(),
        "private".into(),
        "--cap-drop".into(),
        "ALL".into(),
        "--security-opt".into(),
        "no-new-privileges=true".into(),
        "--memory".into(),
        memory.clone(),
        "--memory-swap".into(),
        memory,
        "--cpus".into(),
        cpu,
        "--pids-limit".into(),
        "64".into(),
        "--ulimit".into(),
        "nofile=1024:1024".into(),
        "--init".into(),
        "--log-driver".into(),
        "none".into(),
        "--tmpfs".into(),
        "/tmp:rw,noexec,nosuid,nodev,size=16m,mode=1777".into(),
        "--tmpfs".into(),
        work,
        "--env".into(),
        format!("EXECUTION_ID={}", lease.id),
        format!("sha256:{image_id}"),
        "python".into(),
        "-c".into(),
        script.into(),
    ];
    Ok(args)
}

async fn docker(args: &[String]) -> Result<String, &'static str> {
    // A local, disposable host only. Never forward API/broker/database
    // environment variables or use shell expansion, remote Docker contexts.
    let child = Command::new("docker")
        .env_clear()
        .env("PATH", "/usr/local/bin:/usr/bin:/bin")
        .env("DOCKER_HOST", "unix:///var/run/docker.sock")
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .kill_on_drop(true)
        .output();
    let output = tokio::time::timeout(Duration::from_secs(8), child)
        .await
        .map_err(|_| "fixture provider timed out")?
        .map_err(|_| "fixture provider unavailable")?;
    if !output.status.success() || output.stdout.len() > 4096 {
        return Err("fixture provider operation failed");
    }
    String::from_utf8(output.stdout)
        .map(|value| value.trim().to_string())
        .map_err(|_| "fixture provider invalid response")
}

fn arguments(values: &[&str]) -> Vec<String> {
    values.iter().map(|s| (*s).to_string()).collect()
}

#[async_trait]
impl Provider for DockerFixtures {
    async fn create(&self, lease: &Lease) -> Result<String, &'static str> {
        let tag = image(&lease.profile)?;
        let id = docker(&arguments(&[
            "image", "inspect", "--format", "{{.Id}}", tag,
        ]))
        .await?;
        let digest = id.strip_prefix("sha256:").ok_or("invalid image ID")?;
        let id = docker(&create_args(lease, digest)?).await?;
        if !valid_id(&id) {
            return Err("invalid sandbox identity");
        }
        Ok(id)
    }

    async fn start(&self, sandbox: &str) -> Result<(), &'static str> {
        if !valid_id(sandbox) {
            return Err("invalid sandbox identity");
        }
        docker(&arguments(&["start", sandbox])).await?;
        Ok(())
    }

    async fn status(&self, sandbox: &str) -> Result<Status, &'static str> {
        if !valid_id(sandbox) {
            return Err("invalid sandbox identity");
        }
        let result = docker(&arguments(&[
            "inspect",
            "--format",
            "{{.State.Status}} {{.State.ExitCode}} {{.State.OOMKilled}}",
            sandbox,
        ]))
        .await?;
        let fields: Vec<_> = result.split_whitespace().collect();
        match fields.as_slice() {
            ["running", _, _] => Ok(Status::Running),
            ["exited", code, oom] => Ok(Status::Exited {
                code: code.parse().map_err(|_| "invalid fixture exit")?,
                oom: oom.parse().map_err(|_| "invalid fixture exit")?,
            }),
            _ => Err("fixture state unverified"),
        }
    }

    async fn destroy(&self, sandbox: &str) -> Result<(), &'static str> {
        if !valid_id(sandbox) {
            return Err("invalid sandbox identity");
        }
        docker(&arguments(&["rm", "-f", sandbox])).await?;
        // Confirm absence using a successful query, not an arbitrary inspect error.
        let filter = format!("id={sandbox}");
        let remaining = docker(&arguments(&[
            "ps",
            "-a",
            "--no-trunc",
            "--filter",
            &filter,
            "--format",
            "{{.ID}}",
        ]))
        .await?;
        if remaining.is_empty() {
            Ok(())
        } else {
            Err("fixture teardown unverified")
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fixed_fixture_no_shared_mounts_devices_or_network() {
        let lease = Lease::test();
        let args = create_args(&lease, &"a".repeat(64)).unwrap();
        for forbidden in [
            "--privileged",
            "--mount",
            "--volume",
            "--gpus",
            "--device",
            "--pid",
        ] {
            assert!(!args.iter().any(|value| value == forbidden));
        }
        assert!(args.windows(2).any(|pair| pair == ["--network", "none"]));
        assert!(args.windows(2).any(|pair| pair == ["--memory", "256m"]));
        assert!(args.windows(2).any(|pair| pair == ["--cpus", "0.500"]));
        assert!(args.iter().any(|value| value == "--read-only"));
        let mut untrusted = lease;
        untrusted.fixture = "print(private_data)".into();
        assert!(create_args(&untrusted, &"a".repeat(64)).is_err());
        untrusted.fixture = "isolation".into();
        untrusted.gpu_count = "1".into();
        assert!(create_args(&untrusted, &"a".repeat(64)).is_err());
    }
}
