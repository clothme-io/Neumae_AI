// Private, immutable, bounded object storage for Foundation model artifacts.
use super::domain::Fault;
use axum::body::Bytes;
use chrono::Utc;
use hmac::{Hmac, Mac};
use sha2::{Digest, Sha256};
use std::{sync::Arc, time::Duration};
use uuid::Uuid;

pub const CHUNK_SIZE: usize = 4 * 1024 * 1024;
pub const MAX_BYTES: u64 = 32 * 1024 * 1024 * 1024;

pub fn checksum(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

#[async_trait::async_trait]
pub trait ArtifactStorage: Send + Sync {
    async fn put(&self, id: Uuid, index: u32, bytes: Bytes) -> Result<(), Fault>;
    async fn get(&self, id: Uuid, index: u32) -> Result<Bytes, Fault>;
}

struct S3 {
    client: reqwest::Client,
    endpoint: url::Url,
    host: String,
    bucket: String,
    prefix: &'static str,
    region: String,
    key: String,
    secret: String,
}
fn mac(key: &[u8], message: &str) -> Vec<u8> {
    let mut h = Hmac::<Sha256>::new_from_slice(key).expect("HMAC accepts arbitrary key lengths");
    h.update(message.as_bytes());
    h.finalize().into_bytes().to_vec()
}
fn signature(secret: &str, region: &str, date: &str, canonical: &str) -> (String, String) {
    let day = &date[..8];
    let scope = format!("{day}/{region}/s3/aws4_request");
    let to_sign = format!(
        "AWS4-HMAC-SHA256\n{date}\n{scope}\n{}",
        checksum(canonical.as_bytes())
    );
    let signing = mac(
        &mac(
            &mac(&mac(format!("AWS4{secret}").as_bytes(), day), region),
            "s3",
        ),
        "aws4_request",
    );
    let signature = mac(&signing, &to_sign)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect();
    (scope, signature)
}
impl S3 {
    fn from_env(
        env_prefix: &str,
        prefix: &'static str,
    ) -> Result<Option<Arc<dyn ArtifactStorage>>, String> {
        let names = [
            "ENDPOINT",
            "BUCKET",
            "REGION",
            "ACCESS_KEY_ID",
            "SECRET_ACCESS_KEY",
        ];
        let values: Vec<_> = names
            .iter()
            .map(|n| std::env::var(format!("{env_prefix}{n}")).ok())
            .collect();
        if values.iter().all(Option::is_none) {
            return Ok(None);
        }
        let invalid = || "Invalid private artifact storage configuration".to_string();
        let [endpoint, bucket, region, key, secret]: [String; 5] = values
            .into_iter()
            .collect::<Option<Vec<_>>>()
            .ok_or_else(invalid)?
            .try_into()
            .map_err(|_| invalid())?;
        let endpoint = url::Url::parse(&endpoint).map_err(|_| invalid())?;
        let safe = |s: &str| {
            !s.is_empty()
                && s.bytes()
                    .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.'))
        };
        let loopback = matches!(endpoint.host_str(), Some("localhost" | "127.0.0.1"));
        if !(endpoint.scheme() == "https" || (loopback && endpoint.scheme() == "http"))
            || !endpoint.username().is_empty()
            || endpoint.password().is_some()
            || endpoint.path() != "/"
            || endpoint.query().is_some()
            || endpoint.fragment().is_some()
            || !safe(&bucket)
            || matches!(bucket.as_str(), "." | "..")
            || !safe(&region)
            || !safe(&key)
            || secret.is_empty()
        {
            return Err(invalid());
        }
        let host = endpoint.host_str().ok_or_else(invalid)?;
        let host = match endpoint.port() {
            Some(port) => format!("{host}:{port}"),
            None => host.to_string(),
        };
        let client = reqwest::Client::builder()
            .redirect(reqwest::redirect::Policy::none())
            .timeout(Duration::from_secs(12))
            .build()
            .map_err(|_| invalid())?;
        Ok(Some(Arc::new(Self {
            client,
            endpoint,
            host,
            bucket,
            prefix,
            region,
            key,
            secret,
        })))
    }
    fn request(&self, method: &str, id: Uuid, index: u32, body: &[u8]) -> reqwest::RequestBuilder {
        let path = format!("/{}/{}/{id}/{index}", self.bucket, self.prefix);
        let url = self.endpoint.join(&path).expect("validated path");
        let date = Utc::now().format("%Y%m%dT%H%M%SZ").to_string();
        let hash = checksum(body);
        let put = method == "PUT";
        let mut headers = format!("host:{}\n", self.host);
        if put {
            headers.push_str("if-none-match:*\n");
        }
        headers.push_str(&format!("x-amz-content-sha256:{hash}\nx-amz-date:{date}\n"));
        let signed = if put {
            "host;if-none-match;x-amz-content-sha256;x-amz-date"
        } else {
            "host;x-amz-content-sha256;x-amz-date"
        };
        let canonical = format!("{method}\n{path}\n\n{headers}\n{signed}\n{hash}");
        let (scope, signature) = signature(&self.secret, &self.region, &date, &canonical);
        let auth = format!(
            "AWS4-HMAC-SHA256 Credential={}/{scope}, SignedHeaders={signed}, Signature={signature}",
            self.key
        );
        let req = self
            .client
            .request(
                if put {
                    reqwest::Method::PUT
                } else {
                    reqwest::Method::GET
                },
                url,
            )
            .header("host", &self.host)
            .header("x-amz-date", date)
            .header("x-amz-content-sha256", hash)
            .header("authorization", auth);
        if put {
            req.header("if-none-match", "*")
        } else {
            req
        }
    }
}
pub fn configured(service: crate::Service) -> Result<Option<Arc<dyn ArtifactStorage>>, String> {
    if service == crate::Service::Foundation {
        S3::from_env("NEUMAE_FOUNDATION_ARTIFACT_", "foundation-models")
    } else {
        Ok(None)
    }
}
pub fn configured_labs() -> Result<Option<Arc<dyn ArtifactStorage>>, String> {
    S3::from_env("NEUMAE_LABS_ARTIFACT_", "labs-private")
}
#[async_trait::async_trait]
impl ArtifactStorage for S3 {
    async fn put(&self, id: Uuid, index: u32, bytes: Bytes) -> Result<(), Fault> {
        let response = self
            .request("PUT", id, index, &bytes)
            .body(bytes.clone())
            .send()
            .await
            .map_err(|_| Fault::Unavailable)?;
        if response.status().is_success() {
            return Ok(());
        }
        if response.status() == reqwest::StatusCode::PRECONDITION_FAILED {
            return if self.get(id, index).await? == bytes {
                Ok(())
            } else {
                Err(Fault::Conflict)
            };
        }
        Err(Fault::Unavailable)
    }
    async fn get(&self, id: Uuid, index: u32) -> Result<Bytes, Fault> {
        let mut response = self
            .request("GET", id, index, &[])
            .send()
            .await
            .map_err(|_| Fault::Unavailable)?;
        if !response.status().is_success() {
            return Err(Fault::Unavailable);
        }
        let mut bytes = Vec::new();
        while let Some(part) = response.chunk().await.map_err(|_| Fault::Unavailable)? {
            if bytes.len() + part.len() > CHUNK_SIZE {
                return Err(Fault::Unavailable);
            }
            bytes.extend_from_slice(&part);
        }
        Ok(Bytes::from(bytes))
    }
}

#[cfg(test)]
pub mod tests {
    use super::*;
    #[test]
    fn aws_published_signature_vector() {
        // Public AWS documentation test credentials and GET /test.txt range example.
        let hash = checksum(&[]);
        let canonical = format!(
            "GET\n/test.txt\n\nhost:examplebucket.s3.amazonaws.com\nrange:bytes=0-9\nx-amz-content-sha256:{hash}\nx-amz-date:20130524T000000Z\n\nhost;range;x-amz-content-sha256;x-amz-date\n{hash}"
        );
        let (_, value) = signature(
            "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
            "us-east-1",
            "20130524T000000Z",
            &canonical,
        );
        assert_eq!(
            value,
            "f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41"
        );
    }
    #[tokio::test]
    async fn conditional_binary_roundtrip() {
        use axum::{
            Router,
            extract::{Request, State},
            http::StatusCode,
            response::{IntoResponse, Response},
            routing::any,
        };
        async fn fixture(State(items): State<Arc<Memory>>, req: Request) -> Response {
            let method = req.method().clone();
            let path = req.uri().path().split('/').collect::<Vec<_>>();
            let id = Uuid::parse_str(path[3]).unwrap();
            let index = path[4].parse::<u32>().unwrap();
            assert_eq!(path[1], "fixture");
            assert_eq!(path[2], "foundation-models");
            let date = req.headers()["x-amz-date"].to_str().unwrap().to_owned();
            let auth = req.headers()["authorization"].to_str().unwrap().to_owned();
            let payload_hash = req.headers()["x-amz-content-sha256"]
                .to_str()
                .unwrap()
                .to_owned();
            let host = req.headers()["host"].to_str().unwrap().to_owned();
            let put = method == "PUT";
            if put {
                assert_eq!(req.headers()["if-none-match"], "*");
            }
            let body = axum::body::to_bytes(req.into_body(), CHUNK_SIZE)
                .await
                .unwrap();
            assert_eq!(checksum(&body), payload_hash);
            let path = format!("/fixture/foundation-models/{id}/{index}");
            let (extra, signed) = if put {
                (
                    "if-none-match:*\n",
                    "host;if-none-match;x-amz-content-sha256;x-amz-date",
                )
            } else {
                ("", "host;x-amz-content-sha256;x-amz-date")
            };
            let canonical = format!(
                "{method}\n{path}\n\nhost:{host}\n{extra}x-amz-content-sha256:{payload_hash}\nx-amz-date:{date}\n\n{signed}\n{payload_hash}"
            );
            let (scope, expected) = signature("fixture-secret", "us-east-1", &date, &canonical);
            assert_eq!(
                auth,
                format!(
                    "AWS4-HMAC-SHA256 Credential=fixture-key/{scope}, SignedHeaders={signed}, Signature={expected}"
                )
            );
            if put {
                let mut map = items.0.lock().unwrap();
                if let std::collections::hash_map::Entry::Vacant(entry) = map.entry((id, index)) {
                    entry.insert(body);
                    StatusCode::OK.into_response()
                } else {
                    StatusCode::PRECONDITION_FAILED.into_response()
                }
            } else {
                match items.get(id, index).await {
                    Ok(data) => data.into_response(),
                    Err(_) => StatusCode::NOT_FOUND.into_response(),
                }
            }
        }
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let host = listener.local_addr().unwrap().to_string();
        let app = Router::new()
            .route("/{*path}", any(fixture))
            .with_state(Arc::new(Memory::default()));
        let task = tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
        let s3 = S3 {
            client: reqwest::Client::new(),
            endpoint: url::Url::parse(&format!("http://{host}/")).unwrap(),
            host,
            bucket: "fixture".into(),
            prefix: "foundation-models",
            region: "us-east-1".into(),
            key: "fixture-key".into(),
            secret: "fixture-secret".into(),
        };
        let id = Uuid::new_v4();
        let data = Bytes::from_static(&[0, 255, 128, 42]);
        s3.put(id, 0, data.clone()).await.unwrap();
        s3.put(id, 0, data.clone()).await.unwrap();
        assert!(matches!(
            s3.put(id, 0, Bytes::from_static(b"different")).await,
            Err(Fault::Conflict)
        ));
        assert_eq!(s3.get(id, 0).await.unwrap(), data);
        task.abort();
    }
    #[derive(Default)]
    pub struct Memory(pub std::sync::Mutex<std::collections::HashMap<(Uuid, u32), Bytes>>);
    #[async_trait::async_trait]
    impl ArtifactStorage for Memory {
        async fn put(&self, id: Uuid, index: u32, bytes: Bytes) -> Result<(), Fault> {
            let mut items = self.0.lock().unwrap();
            if let Some(prior) = items.get(&(id, index)) {
                if prior != &bytes {
                    return Err(Fault::Conflict);
                }
            } else {
                items.insert((id, index), bytes);
            }
            Ok(())
        }
        async fn get(&self, id: Uuid, index: u32) -> Result<Bytes, Fault> {
            self.0
                .lock()
                .unwrap()
                .get(&(id, index))
                .cloned()
                .ok_or(Fault::Unavailable)
        }
    }
}
