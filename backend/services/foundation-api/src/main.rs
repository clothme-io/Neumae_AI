use neumae_platform::{Service, run};

#[tokio::main]
async fn main() -> std::process::ExitCode {
    run(Service::Foundation).await
}
