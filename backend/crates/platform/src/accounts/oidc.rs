use super::{
    domain::{Fault, valid_email},
    store::Store,
};
use crate::Service;
use openidconnect::{
    AccessTokenHash, AuthorizationCode, ClientId, ClientSecret, CsrfToken, IssuerUrl, Nonce,
    OAuth2TokenResponse, PkceCodeChallenge, PkceCodeVerifier, RedirectUrl, Scope, TokenResponse,
    core::{CoreAuthenticationFlow, CoreClient, CoreProviderMetadata},
    reqwest,
};
use std::{env, time::Duration};
use url::Url;

// Provider endpoints are configured by deployment, never by a request.
#[derive(Clone)]
pub struct Oidc {
    pub service: Service,
    issuer: IssuerUrl,
    client_id: ClientId,
    secret: ClientSecret,
    pub origin: String,
    pub secure: bool,
    pub registration: bool,
    strong_acr: String,
    http: reqwest::Client,
}

fn allowed_url(url: &Url, local: bool) -> bool {
    let loopback = matches!(url.host_str(), Some("localhost" | "127.0.0.1" | "[::1]"));
    (url.scheme() == "https" || (local && url.scheme() == "http" && loopback))
        && url.username().is_empty()
        && url.password().is_none()
        && url.query().is_none()
        && url.fragment().is_none()
        && url.host_str().is_some()
}

impl Oidc {
    pub fn from_env(service: Service) -> Result<Option<Self>, String> {
        let mode = env::var("NEUMAE_AUTH_MODE").unwrap_or_else(|_| "disabled".into());
        if mode == "disabled" {
            return Ok(None);
        }
        let local = mode == "development";
        if !local && mode != "connected" {
            return Err("invalid NEUMAE_AUTH_MODE".into());
        }
        let get = |suffix: &str| {
            let key = format!("{}{suffix}", service.env_prefix());
            env::var(&key)
                .ok()
                .filter(|v| !v.is_empty())
                .ok_or_else(|| format!("missing {key}"))
        };
        let issuer_str = get("OIDC_ISSUER")?;
        let issuer_url = Url::parse(&issuer_str).map_err(|_| "invalid issuer")?;
        let origin_str = get("PUBLIC_ORIGIN")?;
        let origin_url = Url::parse(&origin_str).map_err(|_| "invalid public origin")?;
        if !allowed_url(&issuer_url, local)
            || !allowed_url(&origin_url, local)
            || origin_url.path() != "/"
        {
            return Err(
                "OIDC origin/issuer must use HTTPS except explicit loopback development".into(),
            );
        }
        if local
            && (!matches!(
                origin_url.host_str(),
                Some("localhost" | "127.0.0.1" | "[::1]")
            ) || !matches!(
                issuer_url.host_str(),
                Some("localhost" | "127.0.0.1" | "[::1]")
            ))
        {
            return Err("development authentication is restricted to loopback".into());
        }
        let http = reqwest::ClientBuilder::new()
            .redirect(reqwest::redirect::Policy::none())
            .timeout(Duration::from_secs(10))
            .build()
            .map_err(|_| "OIDC client initialization failed")?;
        let registration = env::var(format!("{}REGISTRATION_ENABLED", service.env_prefix()))
            .ok()
            .as_deref()
            == Some("true");
        // Explicitly deny public registration until a separate deployment approval.
        if registration && !local {
            return Err("public registration is not enabled by BE-02".into());
        }
        Ok(Some(Self {
            service,
            issuer: IssuerUrl::new(issuer_str).map_err(|_| "invalid issuer")?,
            client_id: ClientId::new(get("OIDC_CLIENT_ID")?),
            secret: ClientSecret::new(get("OIDC_CLIENT_SECRET")?),
            origin: origin_url.origin().ascii_serialization(),
            secure: origin_url.scheme() == "https",
            registration,
            strong_acr: get("OIDC_STRONG_ACR")?,
            http,
        }))
    }
    async fn metadata(&self) -> Result<CoreProviderMetadata, Fault> {
        let metadata = CoreProviderMetadata::discover_async(self.issuer.clone(), &self.http)
            .await
            .map_err(|_| Fault::Unavailable)?;
        // Trusted provider metadata cannot redirect secrets to another origin.
        let origin = self.issuer.url().origin();
        if metadata.authorization_endpoint().url().origin() != origin
            || metadata
                .token_endpoint()
                .is_none_or(|url| url.url().origin() != origin)
            || metadata.jwks_uri().url().origin() != origin
        {
            return Err(Fault::Unavailable);
        }
        Ok(metadata)
    }
    pub async fn begin(&self, store: &Store, signup: bool) -> Result<(String, String), Fault> {
        if signup && !self.registration {
            return Err(Fault::Forbidden);
        }
        let metadata = self.metadata().await?;
        let client = CoreClient::from_provider_metadata(
            metadata,
            self.client_id.clone(),
            Some(self.secret.clone()),
        )
        .set_redirect_uri(
            RedirectUrl::new(format!("{}/api/account/auth/callback", self.origin))
                .map_err(|_| Fault::Unavailable)?,
        );
        let (challenge, verifier) = PkceCodeChallenge::new_random_sha256();
        let mut request = client
            .authorize_url(
                CoreAuthenticationFlow::AuthorizationCode,
                CsrfToken::new_random,
                Nonce::new_random,
            )
            .add_scope(Scope::new("email".into()))
            .add_scope(Scope::new("profile".into()))
            .set_pkce_challenge(challenge);
        if signup {
            request = request.add_extra_param("prompt", "create");
        }
        let (location, state, nonce) = request.url();
        store
            .store_flow(state.secret(), nonce.secret(), verifier.secret())
            .await?;
        Ok((location.to_string(), state.secret().to_string()))
    }
    pub async fn finish(&self, store: &Store, state: &str, code: &str) -> Result<String, Fault> {
        if state.len() > 256 || code.len() > 4096 || state.is_empty() || code.is_empty() {
            return Err(Fault::Invalid);
        }
        let (nonce, verifier) = store.consume_flow(state).await?;
        let metadata = self.metadata().await?;
        let client = CoreClient::from_provider_metadata(
            metadata,
            self.client_id.clone(),
            Some(self.secret.clone()),
        )
        .set_redirect_uri(
            RedirectUrl::new(format!("{}/api/account/auth/callback", self.origin))
                .map_err(|_| Fault::Unavailable)?,
        );
        let response = client
            .exchange_code(AuthorizationCode::new(code.to_string()))
            .map_err(|_| Fault::Unavailable)?
            .set_pkce_verifier(PkceCodeVerifier::new(verifier))
            .request_async(&self.http)
            .await
            .map_err(|_| Fault::Unauthenticated)?;
        let token = response.id_token().ok_or(Fault::Unauthenticated)?;
        let verifier = client.id_token_verifier();
        let claims = token
            .claims(&verifier, &Nonce::new(nonce))
            .map_err(|_| Fault::Unauthenticated)?;
        // Restrict to one audience and verify azp explicitly when present.
        if claims.audiences().len() != 1
            || claims
                .authorized_party()
                .is_some_and(|azp| azp != &self.client_id)
        {
            return Err(Fault::Unauthenticated);
        }
        if let Some(expected) = claims.access_token_hash() {
            let actual = AccessTokenHash::from_token(
                response.access_token(),
                token.signing_alg().map_err(|_| Fault::Unauthenticated)?,
                token
                    .signing_key(&verifier)
                    .map_err(|_| Fault::Unauthenticated)?,
            )
            .map_err(|_| Fault::Unauthenticated)?;
            if actual != *expected {
                return Err(Fault::Unauthenticated);
            }
        }
        let email = claims
            .email()
            .map(|email| email.as_str())
            .filter(|e| valid_email(e))
            .ok_or(Fault::Unauthenticated)?;
        if claims.email_verified() != Some(true) {
            return Err(Fault::Unauthenticated);
        }
        let display = claims
            .preferred_username()
            .map(|v| v.as_str())
            .filter(|s| !s.is_empty() && s.len() <= 128 && !s.chars().any(char::is_control))
            .unwrap_or("Member");
        let strong = claims
            .auth_context_ref()
            .is_some_and(|acr| acr.as_str() == self.strong_acr);
        store
            .login(
                self.issuer.as_str(),
                claims.subject().as_str(),
                email,
                display,
                strong,
            )
            .await
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn development_origin_and_https() {
        assert!(allowed_url(
            &Url::parse("http://127.0.0.1:8080/").unwrap(),
            true
        ));
        assert!(!allowed_url(
            &Url::parse("http://example.test/").unwrap(),
            true
        ));
        assert!(!allowed_url(
            &Url::parse("http://localhost/").unwrap(),
            false
        ));
        assert!(allowed_url(
            &Url::parse("https://example.test/").unwrap(),
            false
        ));
    }
}
