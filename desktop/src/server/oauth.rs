//! The OAuth tokens of the account connected in Wavyn (Twitch, Kick, YouTube): read from the database every time, renewed
//! through the backend before they expire (checked every minute), and the account disconnected when they can't be.

use crate::i18n::tr;
use std::collections::{HashMap, HashSet};
use std::sync::{LazyLock, Mutex};
use std::time::Duration;

use serde_json::{Value, json};

use super::{BACKEND, PLATFORMS, db, http, js, settings, status};

/// Renewed when it expires in less than 5 minutes.
const REFRESH_BEFORE_MS: i64 = 5 * 60_000;
const CHECK_INTERVAL: Duration = Duration::from_secs(60);
/// After a failure, the wait before trying again with that platform.
const RETRY_AFTER_FAILURE_MS: i64 = 5 * 60_000;
/// The margin with which a request renews the token if the timer hasn't.
const ON_DEMAND_MARGIN_MS: i64 = 60_000;

fn field(platform: &str, name: &str) -> Option<String> {
    settings::get(&settings::se_key(platform, name)).filter(|v| !v.is_empty())
}

pub fn access_token_stored(platform: &str) -> Option<String> {
    field(platform, "widget_moderation_access_token")
}

pub fn refresh_token(platform: &str) -> Option<String> {
    field(platform, "widget_moderation_refresh_token")
}

pub fn expires_at(platform: &str) -> Option<i64> {
    field(platform, "widget_moderation_expires_at")
        .and_then(|v| js::number_from_str(&v))
        .filter(|n| *n != 0.0 && n.is_finite())
        .map(|n| n as i64)
}

pub fn client_id(platform: &str) -> Option<String> {
    field(platform, "widget_moderation_client_id")
}

// ── The refresh timer ────────────────────────────────────────────────────────────────────────────────────────────────

static TIMER: Mutex<Option<tokio::task::JoinHandle<()>>> = Mutex::new(None);
static RETRY_AT: LazyLock<Mutex<HashMap<&'static str, i64>>> = LazyLock::new(Default::default);

pub fn initialize() {
    shutdown();
    let task = tokio::spawn(async {
        let mut interval = tokio::time::interval(CHECK_INTERVAL);
        loop {
            interval.tick().await;
            futures_util::future::join_all(PLATFORMS.map(check_platform)).await;
        }
    });
    *TIMER.lock().unwrap() = Some(task);
}

pub fn shutdown() {
    if let Some(task) = TIMER.lock().unwrap().take() {
        task.abort();
    }
    RETRY_AT.lock().unwrap().clear();
}

async fn check_platform(platform: &'static str) {
    let (Some(token), Some(expires)) = (access_token_stored(platform), expires_at(platform)) else {
        return;
    };
    if refresh_token(platform).is_none() || expires > db::now_ms() + REFRESH_BEFORE_MS {
        return;
    }
    if RETRY_AT.lock().unwrap().get(platform).copied().unwrap_or(0) > db::now_ms() {
        return;
    }
    match refresh(platform, Some(&token)).await {
        Ok(_) => {
            RETRY_AT.lock().unwrap().remove(platform);
        }
        Err(e) => {
            RETRY_AT
                .lock()
                .unwrap()
                .insert(platform, db::now_ms() + RETRY_AFTER_FAILURE_MS);
            tracing::warn!("[OAuth] {e}");
        }
    }
}

// ── The tokens ───────────────────────────────────────────────────────────────────────────────────────────────────────

/// The valid access token (None without an account). If it expires soon, it is renewed first.
pub async fn access_token(platform: &str) -> anyhow::Result<Option<String>> {
    let Some(token) = access_token_stored(platform) else {
        return Ok(None);
    };
    if let Some(expires) = expires_at(platform)
        && expires <= db::now_ms() + ON_DEMAND_MARGIN_MS
    {
        return refresh(platform, Some(&token)).await.map(Some);
    }
    Ok(Some(token))
}

/// The renewals running, by platform: simultaneous requests wait for the same one.
static REFRESHING: LazyLock<Mutex<HashMap<String, std::sync::Arc<tokio::sync::Mutex<()>>>>> =
    LazyLock::new(Default::default);

/// Renews the access token and saves the new ones. With `stale`, only if the saved token is still that one (another
/// request may have renewed it): Kick invalidates a refresh token as soon as it is used.
pub async fn refresh(platform: &str, stale: Option<&str>) -> anyhow::Result<String> {
    let lock = REFRESHING
        .lock()
        .unwrap()
        .entry(platform.to_string())
        .or_default()
        .clone();
    let _guard = lock.lock().await;
    let current = access_token_stored(platform);
    if let (Some(stale), Some(current)) = (stale, &current)
        && current != stale
    {
        return Ok(current.clone());
    }
    request_refresh(platform).await
}

/// The backend answers 401 `invalid_refresh_token` when the platform rejects the refresh token
/// (server-backend, src/integrations/oauth/refreshTokens.ts).
fn is_rejected(code: u16, details: &str) -> bool {
    code == 401 || details.contains("invalid_refresh_token")
}

async fn request_refresh(platform: &str) -> anyhow::Result<String> {
    let Some(refresh_token) = refresh_token(platform) else {
        let message = tr!(
            "app.desktop.oauth.thereIsNoRefreshTokenReconnectThe",
            platform = platform
        );
        disconnect(platform, &message, None).await;
        anyhow::bail!(message);
    };
    let response = http()
        .post(format!("{BACKEND}/{platform}-oauth/refresh"))
        .json(&json!({ "refreshToken": refresh_token }))
        .timeout(Duration::from_secs(30))
        .send()
        .await?;
    let code = response.status().as_u16();
    if !response.status().is_success() {
        let details = response.text().await.unwrap_or_default();
        let message = tr!(
            "app.desktop.oauth.couldntRenewTheTokenHttp",
            platform = platform,
            code = code,
            details = details
        )
        .trim()
        .to_string();
        // Only a 401 (invalid_refresh_token) means the platform rejected the refresh token and it won't renew: the
        // account has to be connected again. Anything else (the backend or the platform down, the network...) is
        // retried later without disconnecting it.
        if is_rejected(code, &details) {
            disconnect(platform, &message, None).await;
        }
        anyhow::bail!(message);
    }
    let data: Value = response.json().await?;
    let access = data
        .get("accessToken")
        .and_then(Value::as_str)
        .filter(|t| !t.is_empty());
    let expires = data
        .get("expiresAt")
        .and_then(Value::as_f64)
        .filter(|n| *n != 0.0);
    let (Some(access), Some(expires)) = (access, expires) else {
        anyhow::bail!(tr!(
            "app.desktop.oauth.theTokenRenewalReturnedIncompleteData",
            platform = platform
        ));
    };
    let key = |name: &str| settings::se_key(platform, name);
    settings::set_logged(&key("widget_moderation_access_token"), access);
    settings::set_logged(
        &key("widget_moderation_expires_at"),
        &js::format_number(expires),
    );
    if let Some(refresh) = data
        .get("refreshToken")
        .and_then(Value::as_str)
        .filter(|t| !t.is_empty())
    {
        settings::set_logged(&key("widget_moderation_refresh_token"), refresh);
    }
    let until = chrono::DateTime::from_timestamp_millis(expires as i64)
        .map(|d| {
            d.with_timezone(&chrono::Local)
                .format("%H:%M:%S")
                .to_string()
        })
        .unwrap_or_default();
    tracing::info!("[OAuth] Token de {platform} renovado hasta las {until}.");
    Ok(access.to_string())
}

// ── Disconnecting ────────────────────────────────────────────────────────────────────────────────────────────────────

static DISCONNECTING: LazyLock<Mutex<HashSet<String>>> = LazyLock::new(Default::default);

pub fn label(platform: &str) -> &'static str {
    match platform {
        "twitch" => "Twitch",
        "kick" => "Kick",
        "youtube" => "YouTube",
        _ => "",
    }
}

pub fn clear_tokens(platform: &str) {
    for name in [
        "widget_moderation_client_id",
        "widget_moderation_access_token",
        "widget_moderation_refresh_token",
        "widget_moderation_expires_at",
    ] {
        settings::remove(&settings::se_key(platform, name));
    }
}

/// The reason for the notice of the panels: the technical detail stays in the log.
fn user_reason(reason: &str) -> &'static str {
    let lower = reason.to_lowercase();
    if lower.contains("scope")
        || lower.contains("permiso")
        || lower.contains("permission")
        || lower.contains("authorization")
    {
        tr!("app.desktop.oauth.theAccountIsMissingPermissions")
    } else {
        tr!("app.desktop.oauth.theSessionHasExpiredOrWasRevoked")
    }
}

/// A connection rejected before saving its tokens (without every permission): the account is removed and the panels
/// show it.
pub async fn reject_connection(platform: &str, reason: &str) {
    tracing::warn!(
        "[OAuth] Conexión de {} rechazada: {reason}",
        label(platform)
    );
    clear_tokens(platform);
    status::notify_changed();
    super::platform_account_changed(platform, Some(reason.to_string())).await;
}

/// Disconnects the account as the button does, when its token can't be renewed or it lacks permissions.
pub async fn disconnect(platform: &str, reason: &str, user: Option<&str>) {
    if access_token_stored(platform).is_none() {
        return;
    }
    if !DISCONNECTING.lock().unwrap().insert(platform.to_string()) {
        return;
    }
    tracing::warn!(
        "[OAuth] Desconectando {}: {reason} Vuelve a conectar la cuenta.",
        label(platform)
    );
    clear_tokens(platform);
    status::notify_changed();
    let reason = user.unwrap_or_else(|| user_reason(reason)).to_string();
    Box::pin(super::platform_account_changed(platform, Some(reason))).await;
    DISCONNECTING.lock().unwrap().remove(platform);
}

#[cfg(test)]
mod tests {
    use super::is_rejected;

    #[test]
    fn only_a_rejected_refresh_token_disconnects() {
        assert!(is_rejected(401, r#"{"error":"invalid_refresh_token"}"#));
        assert!(is_rejected(401, r#"{"error":"token_refresh_failed"}"#));
        assert!(!is_rejected(502, r#"{"error":"token_refresh_failed"}"#));
        assert!(!is_rejected(500, r#"{"error":"token_refresh_failed"}"#));
        assert!(!is_rejected(503, ""));
    }
}
