//! The Twitch account connected in Wavyn: its EventSub (AutoMod, redemptions, chat notices), which reconnects by itself
//! if it falls or Twitch stops sending keepalives, and the moderation through Helix (bans, pins, messages...).

use crate::i18n::{tr, tr_count};
use std::collections::HashSet;
use std::future::Future;
use std::pin::Pin;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{LazyLock, Mutex};
use std::time::Duration;

use futures_util::{SinkExt, StreamExt};
use reqwest::Method;
use serde_json::{Map, Value, json};
use tokio_tungstenite::tungstenite::Message;

use super::{
    TWITCH, UserError, chat, db, http, js, msg, oauth, redemptions, status, user_error, viewer, ws,
};

const API: &str = "https://api.twitch.tv/helix";
const EVENTSUB_URL: &str = "wss://eventsub.wss.twitch.tv/ws";
const EMOTES_CDN: &str = "https://static-cdn.jtvnw.net/emoticons/v2";
/// The waits between retries of EventSub or the API of Twitch (the last one repeats).
const RETRY_DELAYS_MS: [u64; 4] = [5000, 10_000, 30_000, 60_000];
fn expired_message() -> &'static str {
    tr!("app.desktop.twitch.theTwitchTokenHasExpiredOrIs")
}
pub fn not_affiliate_message() -> &'static str {
    tr!("app.desktop.twitch.thisChannelHasNoPointRewardsTwitch")
}

/// The account isn't connected, its token expired or it lacks a permission: it has to be connected again (401).
fn auth_error(message: impl Into<String>) -> anyhow::Error {
    user_error(401, message)
}

pub fn is_auth_error(error: &anyhow::Error) -> bool {
    error
        .downcast_ref::<UserError>()
        .is_some_and(|e| e.status == 401)
}

/// Twitch only has channel points in affiliate or partner channels: to the rest it answers 403 "The broadcaster must
/// have partner or affiliate status". It isn't an error of the account.
pub fn is_not_affiliate_error(error: &anyhow::Error) -> bool {
    error
        .to_string()
        .to_lowercase()
        .contains("partner or affiliate")
}

#[derive(Clone)]
pub struct User {
    pub id: String,
    pub display_name: String,
}

struct State {
    user: Option<User>,
    /// The EventSub socket of now (its number) and its task.
    socket: Option<u64>,
    task: Option<tokio::task::JoinHandle<()>>,
    retry: Option<tokio::task::JoinHandle<()>>,
    shutting_down: bool,
    health: Map<String, Value>,
    attempts: usize,
    session_id: Option<String>,
    manageable: Option<(HashSet<String>, i64)>,
}

static STATE: LazyLock<Mutex<State>> = LazyLock::new(|| {
    Mutex::new(State {
        user: None,
        socket: None,
        task: None,
        retry: None,
        shutting_down: false,
        health: disabled_health(),
        attempts: 0,
        session_id: None,
        manageable: None,
    })
});
static SOCKETS: AtomicU64 = AtomicU64::new(0);

fn disabled_health() -> Map<String, Value> {
    let mut health = Map::new();
    health.insert("state".into(), json!("disabled"));
    health.insert(
        "text".into(),
        json!(tr!("app.desktop.kick.noAccountConnected")),
    );
    health
}

fn connected() -> bool {
    oauth::access_token_stored(TWITCH).is_some()
}

/// Merges the fields into the health of EventSub and tells the panels.
fn set_health(fields: Value) {
    {
        let mut state = STATE.lock().unwrap();
        if let Value::Object(fields) = fields {
            state.health.extend(fields);
        }
    }
    status::notify_changed();
}

/// The same, without telling the panels (the close of the socket will).
fn mark_health(fields: Value) {
    let mut state = STATE.lock().unwrap();
    if let Value::Object(fields) = fields {
        state.health.extend(fields);
    }
}

pub fn events_health() -> Value {
    if !connected() {
        return Value::Object(disabled_health());
    }
    Value::Object(STATE.lock().unwrap().health.clone())
}

// ── Helix ────────────────────────────────────────────────────────────────────────────────────────────────────────────

async fn access_token() -> anyhow::Result<String> {
    match oauth::access_token(TWITCH).await {
        Ok(Some(token)) => Ok(token),
        Ok(None) => Err(auth_error(tr!(
            "app.desktop.twitch.twitchIsNotConnectedSignInWith"
        ))),
        Err(_) => Err(auth_error(expired_message())),
    }
}

fn client_id() -> anyhow::Result<String> {
    // The Client ID of the OAuth app registered in Twitch
    oauth::client_id(TWITCH).ok_or_else(|| {
        anyhow::anyhow!(tr!(
            "app.desktop.twitch.couldntGetTheTwitchClientIdReconnect"
        ))
    })
}

async fn send(
    method: &Method,
    endpoint: &str,
    body: Option<&Value>,
    token: &str,
    client: &str,
) -> anyhow::Result<reqwest::Response> {
    let mut request = http()
        .request(method.clone(), format!("{API}{endpoint}"))
        .bearer_auth(token)
        .header("Client-Id", client)
        .timeout(Duration::from_secs(30));
    if let Some(body) = body {
        request = request.json(body);
    }
    Ok(request.send().await?)
}

async fn error_message(response: reqwest::Response) -> String {
    response
        .json::<Value>()
        .await
        .ok()
        .and_then(|v| v.get("message").and_then(Value::as_str).map(String::from))
        .unwrap_or_default()
}

fn forget_user() {
    STATE.lock().unwrap().user = None;
}

async fn request(method: Method, endpoint: &str, body: Option<Value>) -> anyhow::Result<Value> {
    let client = client_id()?;
    let token = access_token().await?;
    let mut response = send(&method, endpoint, body.as_ref(), &token, &client).await?;
    if response.status().as_u16() == 401 {
        let details = error_message(response).await;
        // Revoked or expired early (not a missing scope): renewed and tried once more
        let refreshed = if details.to_lowercase().contains("scope") {
            None
        } else {
            oauth::refresh(TWITCH, Some(&token)).await.ok()
        };
        match refreshed {
            Some(refreshed) => {
                response = send(&method, endpoint, body.as_ref(), &refreshed, &client).await?
            }
            None => return Err(failure(401, details).await),
        }
    }
    let code = response.status().as_u16();
    if !response.status().is_success() {
        let details = error_message(response).await;
        return Err(failure(code, details).await);
    }
    // Some requests of Twitch answer 204 without a body
    if code == 204 {
        return Ok(Value::Null);
    }
    let text = response.text().await?;
    Ok(serde_json::from_str(&text).unwrap_or(Value::Null))
}

/// The error of an answer of Helix that failed.
async fn failure(code: u16, details: String) -> anyhow::Error {
    let lower = details.to_lowercase();
    // Twitch also answers 401 when a scope is missing: the account is disconnected to connect it again with it
    if code == 401 && lower.contains("scope") {
        let message = tr!(
            "app.desktop.twitch.theConnectedTwitchAccountDoesntHaveThe",
            details = details
        );
        forget_user();
        oauth::disconnect(TWITCH, &message, None).await;
        return auth_error(message);
    }
    if code == 401 {
        forget_user();
        oauth::disconnect(TWITCH, expired_message(), None).await;
        return auth_error(expired_message());
    }
    // EventSub answers 403 "subscription missing proper authorization" when the token lacks the scope
    if code == 403 && (lower.contains("missing proper authorization") || lower.contains("scope")) {
        let message = tr!("app.desktop.twitch.missingPermissions", details = details);
        forget_user();
        oauth::disconnect(TWITCH, &message, None).await;
        return auth_error(message);
    }
    if code == 403 {
        return anyhow::anyhow!(
            "{}{}",
            tr!("app.desktop.twitch.denied"),
            if details.is_empty() {
                String::new()
            } else {
                format!(" {details}")
            }
        );
    }
    let reason = if details.is_empty() {
        reqwest::StatusCode::from_u16(code)
            .ok()
            .and_then(|s| s.canonical_reason())
            .unwrap_or("")
            .to_string()
    } else {
        details
    };
    anyhow::anyhow!(tr!(
        "app.desktop.twitch.twitchError",
        code = code,
        reason = reason
    ))
}

fn query(params: &[(&str, &str)]) -> String {
    params
        .iter()
        .map(|(k, v)| {
            format!(
                "{k}={}",
                percent_encoding::utf8_percent_encode(v, percent_encoding::NON_ALPHANUMERIC)
            )
        })
        .collect::<Vec<_>>()
        .join("&")
}

fn first(response: &Value) -> Option<&Value> {
    response.get("data").and_then(|d| d.get(0))
}

/// The id of the account connected (its channel).
pub async fn own_id() -> anyhow::Result<String> {
    Ok(authenticated_user().await?.id)
}

async fn authenticated_user() -> anyhow::Result<User> {
    if let Some(user) = STATE.lock().unwrap().user.clone() {
        return Ok(user);
    }
    let response = request(Method::GET, "/users", None).await?;
    let user = first(&response).ok_or_else(|| {
        anyhow::anyhow!(tr!(
            "app.desktop.twitch.couldntGetTheAuthenticatedTwitchUser"
        ))
    })?;
    let user = User {
        id: js::string_or(user.get("id"), ""),
        display_name: js::string_or(user.get("display_name"), ""),
    };
    STATE.lock().unwrap().user = Some(user.clone());
    Ok(user)
}

/// The permissions the connected account has. Asked before using the optional ones: the accounts connected before Wavyn
/// asked for them don't have them, and a rejected request disconnects the account.
async fn granted_scopes() -> anyhow::Result<Vec<String>> {
    let response = http()
        .get("https://id.twitch.tv/oauth2/validate")
        .header("Authorization", format!("OAuth {}", access_token().await?))
        .timeout(Duration::from_secs(15))
        .send()
        .await?;
    if !response.status().is_success() {
        anyhow::bail!(tr!(
            "desktop.twitch.twitchDidntValidateTheTokenHttp",
            status = response.status().as_u16()
        ));
    }
    let data: Value = response.json().await?;
    Ok(data
        .get("scopes")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(|s| s.as_str().map(String::from))
        .collect())
}

/// Who a user of the chat is and since when they follow the channel.
pub async fn viewer(user_id: &str) -> anyhow::Result<Map<String, Value>> {
    let mut info = Map::new();
    if !connected() {
        info.insert("needsReconnect".into(), json!(true));
        return Ok(info);
    }
    let channel = authenticated_user().await?;
    let date = |value: Option<&Value>| value.and_then(Value::as_str).and_then(js::parse_date);
    let response = request(
        Method::GET,
        &format!("/users?{}", query(&[("id", user_id)])),
        None,
    )
    .await?;
    if let Some(user) = first(&response) {
        if let Some(avatar) = user
            .get("profile_image_url")
            .and_then(Value::as_str)
            .filter(|a| !a.is_empty())
        {
            info.insert("avatarUrl".into(), json!(avatar));
        }
        if let Some(at) = date(user.get("created_at")) {
            info.insert("createdAt".into(), json!(at));
        }
    }
    // Nobody can follow their own channel: its followers instead
    if user_id == channel.id {
        let endpoint = format!(
            "/channels/followers?{}",
            query(&[("broadcaster_id", &channel.id), ("first", "1")])
        );
        match request(Method::GET, &endpoint, None).await {
            Ok(followers) => {
                if let Some(total) = followers.get("total").and_then(Value::as_i64) {
                    info.insert("followers".into(), json!(total));
                }
            }
            Err(e) => tracing::warn!("[Twitch] No se pudieron saber los seguidores: {e:#}"),
        }
        return Ok(info);
    }
    // Without the permission Twitch doesn't fail: it answers as if they didn't follow the channel
    match granted_scopes().await {
        Ok(scopes) if scopes.iter().any(|s| s == "moderator:read:followers") => {
            let endpoint = format!(
                "/channels/followers?{}",
                query(&[("broadcaster_id", &channel.id), ("user_id", user_id)])
            );
            match request(Method::GET, &endpoint, None).await {
                Ok(followers) => {
                    let since = date(first(&followers).and_then(|f| f.get("followed_at")));
                    info.insert("followedAt".into(), json!(since));
                }
                Err(e) => tracing::warn!("[Twitch] No se pudo saber si sigue el canal: {e:#}"),
            }
        }
        Ok(_) => {
            info.insert("needsReconnect".into(), json!(true));
        }
        Err(e) => tracing::warn!("[Twitch] No se pudieron comprobar los permisos: {e:#}"),
    }
    Ok(info)
}

// ── The moderation of the channel ────────────────────────────────────────────────────────────────────────────────────

/// What channel.moderate needs besides the permissions Wavyn always asks for.
const MODERATE_SCOPES: [&str; 5] = [
    "moderator:read:blocked_terms",
    "moderator:read:chat_settings",
    "moderator:read:unban_requests",
    "moderator:read:moderators",
    "moderator:read:vips",
];

static MODERATE: AtomicBool = AtomicBool::new(false);

/// If Twitch notifies the moderation actions of the channel, with who does them.
pub fn receives_moderation() -> bool {
    MODERATE.load(Ordering::SeqCst)
}

/// Optional: without the permissions, only the actions done from Wavyn are known.
async fn subscribe_moderation(socket: u64, user: &User, session_id: &str) {
    let scopes = granted_scopes().await.unwrap_or_default();
    if !MODERATE_SCOPES
        .iter()
        .all(|s| scopes.iter().any(|g| g == s))
    {
        tracing::info!(
            "[TwitchEventSub] Sin el historial de moderación: se activa al volver a conectar Twitch."
        );
        return;
    }
    let body = json!({
        "type": "channel.moderate",
        "version": "2",
        "condition": { "broadcaster_user_id": user.id, "moderator_user_id": user.id },
        "transport": { "method": "websocket", "session_id": session_id },
    });
    match request(Method::POST, "/eventsub/subscriptions", Some(body)).await {
        Ok(_) if is_current(socket) => {
            MODERATE.store(true, Ordering::SeqCst);
            tracing::info!("[TwitchEventSub] Suscripción a acciones de moderación activa.");
        }
        Ok(_) => {}
        Err(e) => {
            tracing::warn!("[TwitchEventSub] Sin las acciones de moderación: {e:#}");
        }
    }
}

static SHIELD: AtomicBool = AtomicBool::new(false);

/// If Twitch notifies when the shield mode begins and ends (with who does it).
pub fn receives_shield_mode() -> bool {
    SHIELD.load(Ordering::SeqCst)
}

/// Optional, as channel.moderate: the accounts connected before Wavyn asked for the permission don't have it.
async fn subscribe_shield_mode(socket: u64, user: &User, session_id: &str) {
    let scopes = granted_scopes().await.unwrap_or_default();
    if !scopes.iter().any(|s| s == "moderator:manage:shield_mode") {
        return;
    }
    let mut subscribed = true;
    for kind in ["channel.shield_mode.begin", "channel.shield_mode.end"] {
        let body = json!({
            "type": kind,
            "version": "1",
            "condition": { "broadcaster_user_id": user.id, "moderator_user_id": user.id },
            "transport": { "method": "websocket", "session_id": session_id },
        });
        if let Err(e) = request(Method::POST, "/eventsub/subscriptions", Some(body)).await {
            tracing::warn!("[TwitchEventSub] Sin los avisos del modo escudo: {e:#}");
            subscribed = false;
        }
    }
    if subscribed && is_current(socket) {
        SHIELD.store(true, Ordering::SeqCst);
        tracing::info!("[TwitchEventSub] Suscripción al modo escudo activa.");
    }
}

/// The shield mode turned on or off (channel.shield_mode.begin and .end).
fn parse_shield_mode(id: &str, kind: &str, event: &Value) -> viewer::Sanction<'static> {
    viewer::Sanction {
        id: id.into(),
        platform: TWITCH,
        action: if kind.ends_with(".begin") {
            "shield"
        } else {
            "shieldoff"
        },
        user_id: String::new(),
        user_name: None,
        moderator: event
            .get("moderator_user_name")
            .and_then(Value::as_str)
            .map(String::from),
        seconds: None,
        detail: None,
        reference: None,
    }
}

/// The actions of the history for the modes changed by a PATCH of the settings of the chat, with their time.
pub fn mode_actions(patch: &Value) -> Vec<(&'static str, Option<i64>)> {
    let on = |key: &str| patch.get(key).and_then(Value::as_bool);
    let number = |key: &str| patch.get(key).and_then(Value::as_i64);
    let mut actions = Vec::new();
    for (key, active, inactive) in [
        ("slow_mode", "slow", "slowoff"),
        ("follower_mode", "followers", "followersoff"),
        ("subscriber_mode", "subscribers", "subscribersoff"),
        ("emote_mode", "emoteonly", "emoteonlyoff"),
        ("unique_chat_mode", "uniquechat", "uniquechatoff"),
    ] {
        match on(key) {
            Some(true) => actions.push((
                active,
                match key {
                    "slow_mode" => number("slow_mode_wait_time"),
                    "follower_mode" => number("follower_mode_duration").map(|m| m * 60),
                    _ => None,
                },
            )),
            Some(false) => actions.push((inactive, None)),
            None => {}
        }
    }
    actions
}

/// The changes of the whole chat of a channel.moderate: its modes and clearing it. The data of the slow and the
/// followers-only modes come in a field with their name.
fn parse_chat_moderate(id: &str, event: &Value, action: &str) -> Option<viewer::Sanction<'static>> {
    let action = match action {
        "slow" => "slow",
        "slowoff" => "slowoff",
        "followers" => "followers",
        "followersoff" => "followersoff",
        "subscribers" => "subscribers",
        "subscribersoff" => "subscribersoff",
        "emoteonly" => "emoteonly",
        "emoteonlyoff" => "emoteonlyoff",
        "uniquechat" => "uniquechat",
        "uniquechatoff" => "uniquechatoff",
        "clear" => "clear",
        _ => return None,
    };
    let seconds = match action {
        "slow" => event
            .pointer("/slow/wait_time_seconds")
            .and_then(Value::as_i64),
        "followers" => event
            .pointer("/followers/follow_duration_minutes")
            .and_then(Value::as_i64)
            .map(|minutes| minutes * 60),
        _ => None,
    };
    Some(viewer::Sanction {
        id: id.into(),
        platform: TWITCH,
        action,
        user_id: String::new(),
        user_name: None,
        moderator: event
            .get("moderator_user_name")
            .and_then(Value::as_str)
            .map(String::from),
        seconds,
        detail: None,
        reference: None,
    })
}

/// The action of a channel.moderate on a user: the data of each one come in a field with its name.
fn parse_moderate(id: &str, event: &Value, now: i64) -> Option<viewer::Sanction<'static>> {
    let name = event.get("action").and_then(Value::as_str)?;
    if let Some(chat) = parse_chat_moderate(id, event, name) {
        return Some(chat);
    }
    let action = match name {
        "ban" => "ban",
        "timeout" => "timeout",
        "unban" => "unban",
        "untimeout" => "untimeout",
        "warn" => "warn",
        "delete" => "delete",
        "mod" => "mod",
        "unmod" => "unmod",
        "vip" => "vip",
        "unvip" => "unvip",
        "approve_unban_request" => "approve_unban_request",
        "deny_unban_request" => "deny_unban_request",
        // The settings of the chat and what is done in the other channels of a shared chat
        _ => return None,
    };
    let data = [action, "unban_request"]
        .iter()
        .find_map(|key| event.get(*key).filter(|v| v.is_object()))?;
    let text = |key: &str| {
        data.get(key)
            .and_then(Value::as_str)
            .filter(|v| !v.is_empty())
    };
    Some(viewer::Sanction {
        id: id.into(),
        platform: TWITCH,
        action,
        user_id: text("user_id")?.to_string(),
        user_name: text("user_name")
            .or_else(|| text("user_login"))
            .map(String::from),
        moderator: event
            .get("moderator_user_name")
            .and_then(Value::as_str)
            .map(String::from),
        seconds: text("expires_at")
            .and_then(js::parse_date)
            .map(|at| ((at - now) as f64 / 1000.0).round().max(1.0) as i64),
        detail: ["message_body", "reason", "moderator_message"]
            .iter()
            .find_map(|key| text(key))
            .map(String::from),
        reference: text("message_id").map(String::from),
    })
}

// ── EventSub ─────────────────────────────────────────────────────────────────────────────────────────────────────────

fn clear_timers(state: &mut State) {
    if let Some(retry) = state.retry.take() {
        retry.abort();
    }
}

fn initialize_boxed() -> Pin<Box<dyn Future<Output = ()> + Send>> {
    Box::pin(initialize())
}

/// Prepares the account and EventSub again later, with growing waits.
fn schedule_retry(reason: String) {
    let delay = {
        let mut state = STATE.lock().unwrap();
        if state.shutting_down {
            return;
        }
        clear_timers(&mut state);
        let delay = RETRY_DELAYS_MS[state.attempts.min(RETRY_DELAYS_MS.len() - 1)];
        state.attempts += 1;
        state.retry = Some(tokio::spawn(async move {
            tokio::time::sleep(Duration::from_millis(delay)).await;
            STATE.lock().unwrap().retry = None;
            initialize_boxed().await;
        }));
        delay
    };
    set_health(json!({
        "state": "connecting",
        "text": tr!("app.desktop.kick.reconnecting"),
        "error": reason,
        "retryAt": db::now_ms() + delay as i64,
    }));
}

pub async fn initialize() {
    let attempts = {
        let mut state = STATE.lock().unwrap();
        state.shutting_down = false;
        state.user = None;
        clear_timers(&mut state);
        state.attempts
    };
    // The start of Wavyn isn't blocked if Twitch isn't connected
    if !connected() {
        set_health(
            json!({ "state": "disabled", "text": tr!("app.desktop.kick.noAccountConnected"), "error": null, "retryAt": null }),
        );
        return;
    }
    set_health(json!({
        "state": "connecting",
        "text": if attempts > 0 { tr!("app.desktop.kick.reconnecting") } else { tr!("app.desktop.kick.connecting") },
        "retryAt": null,
    }));
    match authenticated_user().await {
        Ok(user) => {
            redemptions::register_resolver(TWITCH);
            connect_eventsub(user);
            tracing::info!("[TwitchModeration] Cuenta de Twitch preparada.");
        }
        Err(error) => {
            forget_user();
            if is_auth_error(&error) {
                // The account is disconnected: it has to be connected again
                tracing::warn!("[TwitchModeration] {error}");
                set_health(json!({
                    "state": "error",
                    "text": tr!("app.desktop.twitch.reconnectTwitch"),
                    "error": tr!("app.desktop.twitch.reconnectTheTwitchAccount"),
                    "retryAt": null,
                }));
            } else {
                // The API of Twitch down, without connection...: tried again
                tracing::error!("[TwitchModeration] No se pudo preparar la cuenta: {error:#}");
                schedule_retry(tr!("app.desktop.twitch.cantConnectToTwitchItWillBe").into());
            }
        }
    }
}

/// Refreshing the status (dashboard), without cutting a connection that works: validates the token and that the session
/// of EventSub still has active subscriptions. If it is stopped, it connects again.
pub async fn check_status() {
    if !connected() {
        set_health(
            json!({ "state": "disabled", "text": tr!("app.desktop.kick.noAccountConnected"), "error": null, "retryAt": null }),
        );
        return;
    }
    let (retrying, socket) = {
        let state = STATE.lock().unwrap();
        (state.retry.is_some(), state.socket)
    };
    // Already reconnecting: the pending retry takes care
    if retrying {
        return;
    }
    let Some(socket) = socket else {
        initialize().await;
        return;
    };
    let checked = async {
        forget_user();
        authenticated_user().await?;
        let Some(session) = STATE.lock().unwrap().session_id.clone() else {
            return Ok(true);
        };
        let response = request(Method::GET, "/eventsub/subscriptions?status=enabled", None).await?;
        let active = response
            .get("data")
            .and_then(Value::as_array)
            .map(|subscriptions| {
                subscriptions
                    .iter()
                    .filter(|s| {
                        s.pointer("/transport/session_id").and_then(Value::as_str) == Some(&session)
                    })
                    .count()
            })
            .unwrap_or(0);
        anyhow::Ok(active > 0)
    }
    .await;
    match checked {
        Ok(true) => set_health(json!({})),
        Ok(false) => {
            // Twitch left the session without subscriptions: no event would arrive
            terminate(
                socket,
                json!({ "state": "connecting", "error": tr!("app.desktop.twitch.twitchStoppedSendingEventsItWillBe") }),
            );
        }
        Err(error) if is_auth_error(&error) => set_health(json!({
            "state": "error",
            "text": tr!("app.desktop.twitch.reconnectTwitch"),
            "error": tr!("app.desktop.twitch.reconnectTheTwitchAccount"),
            "retryAt": null,
        })),
        Err(_) => set_health(json!({
            "state": "error",
            "text": tr!("app.desktop.twitch.cantConnectToTwitch"),
            "error": tr!("app.desktop.twitch.cantConnectToTwitchTryAgainIn"),
        })),
    }
}

/// The account connected or disconnected from Wavyn, or the reconnect button of the dashboard.
pub async fn restart() {
    shutdown().await;
    {
        let mut state = STATE.lock().unwrap();
        state.manageable = None;
        state.attempts = 0;
    }
    initialize().await;
}

pub async fn shutdown() {
    let mut state = STATE.lock().unwrap();
    state.shutting_down = true;
    state.user = None;
    clear_timers(&mut state);
    close_socket(&mut state);
}

fn close_socket(state: &mut State) {
    MODERATE.store(false, Ordering::SeqCst);
    SHIELD.store(false, Ordering::SeqCst);
    state.socket = None;
    if let Some(task) = state.task.take() {
        task.abort();
    }
}

fn connect_eventsub(user: User) {
    let mut state = STATE.lock().unwrap();
    if state.shutting_down || state.socket.is_some() {
        return;
    }
    let socket = SOCKETS.fetch_add(1, Ordering::SeqCst) + 1;
    state.socket = Some(socket);
    state.task = Some(tokio::spawn(run(socket, user)));
}

fn is_current(socket: u64) -> bool {
    STATE.lock().unwrap().socket == Some(socket)
}

/// Ends the session from outside (a dead session): the close schedules the retry.
fn terminate(socket: u64, health: Value) {
    {
        let mut state = STATE.lock().unwrap();
        if state.socket != Some(socket) {
            return;
        }
        if let Some(task) = state.task.take() {
            task.abort();
        }
    }
    mark_health(health);
    closed(socket, 1006);
}

fn closed(socket: u64, code: u16) {
    let reason = {
        let mut state = STATE.lock().unwrap();
        if state.socket != Some(socket) {
            return;
        }
        state.socket = None;
        state.task = None;
        let online = state.health.get("state") == Some(&json!("online"));
        let error = state
            .health
            .get("error")
            .and_then(Value::as_str)
            .map(String::from);
        match error {
            Some(error) if !online => error,
            _ => tr!("app.desktop.twitch.theConnectionToTwitchWasLostIt").into(),
        }
    };
    tracing::warn!("[TwitchEventSub] Conexión cerrada ({code})");
    schedule_retry(reason);
}

type Stream =
    tokio_tungstenite::WebSocketStream<tokio_tungstenite::MaybeTlsStream<tokio::net::TcpStream>>;

async fn run(socket: u64, user: User) {
    let code = session(socket, &user).await;
    closed(socket, code);
}

/// The EventSub connection, following the session_reconnect of Twitch, until it closes or stops sending keepalives.
async fn session(socket: u64, user: &User) -> u16 {
    MODERATE.store(false, Ordering::SeqCst);
    SHIELD.store(false, Ordering::SeqCst);
    let mut stream: Stream = match tokio_tungstenite::connect_async(EVENTSUB_URL).await {
        Ok((stream, _)) => stream,
        Err(e) => {
            tracing::warn!("[TwitchEventSub] Conexión perdida ({e}): se reconecta.");
            return 1006;
        }
    };
    let mut keepalive = Duration::from_secs(30);
    // The new connection of a session_reconnect inherits the subscriptions
    let mut reconnected = false;
    loop {
        let next = tokio::time::timeout(keepalive, stream.next()).await;
        let message = match next {
            Err(_) => {
                tracing::warn!(
                    "[TwitchEventSub] Twitch ha dejado de enviar keepalives: se reconecta."
                );
                mark_health(json!({
                    "state": "connecting",
                    "error": tr!("app.desktop.twitch.twitchStoppedSendingEventsItWillBe"),
                }));
                return 1006;
            }
            Ok(None) => return 1006,
            Ok(Some(Err(e))) => {
                tracing::warn!("[TwitchEventSub] Conexión perdida ({e}): se reconecta.");
                return 1006;
            }
            Ok(Some(Ok(Message::Close(frame)))) => {
                return frame.map(|f| u16::from(f.code)).unwrap_or(1005);
            }
            Ok(Some(Ok(Message::Ping(data)))) => {
                let _ = stream.send(Message::Pong(data)).await;
                continue;
            }
            Ok(Some(Ok(Message::Text(text)))) => text.to_string(),
            Ok(Some(Ok(_))) => continue,
        };
        if !is_current(socket) {
            return 1000;
        }
        STATE
            .lock()
            .unwrap()
            .health
            .insert("lastMessageAt".into(), json!(db::now_ms()));
        let Ok(frame) = serde_json::from_str::<Value>(&message) else {
            continue;
        };
        match frame
            .pointer("/metadata/message_type")
            .and_then(Value::as_str)
        {
            Some("session_reconnect") => {
                if let Some(url) = frame
                    .pointer("/payload/session/reconnect_url")
                    .and_then(Value::as_str)
                {
                    match tokio_tungstenite::connect_async(url).await {
                        Ok((replacement, _)) => {
                            let _ = stream.close(None).await;
                            stream = replacement;
                            reconnected = true;
                        }
                        Err(e) => {
                            tracing::warn!(
                                "[TwitchEventSub] Conexión perdida ({e}): se reconecta."
                            );
                            return 1006;
                        }
                    }
                }
            }
            Some("session_welcome") => {
                let seconds = frame
                    .pointer("/payload/session/keepalive_timeout_seconds")
                    .and_then(js::number)
                    .unwrap_or(0.0);
                if seconds > 0.0 {
                    keepalive = Duration::from_secs_f64(seconds + 10.0);
                }
                let session_id = frame
                    .pointer("/payload/session/id")
                    .and_then(Value::as_str)
                    .map(String::from);
                STATE.lock().unwrap().session_id = session_id.clone();
                if reconnected {
                    continue;
                }
                let Some(session_id) = session_id else {
                    continue;
                };
                // The subscriptions are made in parallel while the keepalives keep arriving
                let user = user.clone();
                tokio::spawn(async move {
                    subscribe(socket, &user, &session_id).await;
                });
            }
            Some("notification") => {
                let kind = frame
                    .pointer("/payload/subscription/type")
                    .and_then(Value::as_str)
                    .unwrap_or_default();
                let event = frame
                    .pointer("/payload/event")
                    .cloned()
                    .unwrap_or(Value::Null);
                if kind == "automod.message.hold" {
                    automod_held(&event);
                } else if kind == "channel.moderate" {
                    let id = frame
                        .pointer("/metadata/message_id")
                        .and_then(Value::as_str)
                        .unwrap_or_default();
                    if let Some(sanction) = parse_moderate(id, &event, db::now_ms()) {
                        viewer::record(sanction);
                    }
                } else if kind.starts_with("channel.shield_mode.") {
                    let id = frame
                        .pointer("/metadata/message_id")
                        .and_then(Value::as_str)
                        .unwrap_or_default();
                    viewer::record(parse_shield_mode(id, kind, &event));
                } else {
                    let kind = kind.to_string();
                    let broadcaster = user.id.clone();
                    tokio::spawn(async move { process_event(&kind, event, &broadcaster).await });
                }
            }
            _ => {}
        }
    }
}

async fn subscribe(socket: u64, user: &User, session_id: &str) {
    // Each subscription on its own: if the permission of one is missing, the rest keep working
    let subscriptions = [
        (
            "automod.message.hold",
            json!({ "broadcaster_user_id": user.id, "moderator_user_id": user.id }),
            "mensajes retenidos por AutoMod",
            "moderator:manage:automod",
        ),
        (
            "channel.channel_points_custom_reward_redemption.add",
            json!({ "broadcaster_user_id": user.id }),
            "recompensas reclamadas",
            "channel:manage:redemptions",
        ),
        (
            "channel.channel_points_custom_reward_redemption.update",
            json!({ "broadcaster_user_id": user.id }),
            "cambios de estado de las recompensas reclamadas",
            "channel:manage:redemptions",
        ),
        (
            "channel.chat.notification",
            json!({ "broadcaster_user_id": user.id, "user_id": user.id }),
            "avisos del chat",
            "user:read:chat",
        ),
    ];
    let total = subscriptions.len();
    let results = futures_util::future::join_all(subscriptions.into_iter().map(|(kind, condition, label, scope)| async move {
        let body = json!({
            "type": kind,
            "version": "1",
            "condition": condition,
            "transport": { "method": "websocket", "session_id": session_id },
        });
        match request(Method::POST, "/eventsub/subscriptions", Some(body)).await {
            Ok(_) => {
                tracing::info!("[TwitchEventSub] Suscripción a {label} activa.");
                0
            }
            // A channel without points: there are no redemptions to listen to
            Err(error) if is_not_affiliate_error(&error) => {
                tracing::info!("[TwitchEventSub] Sin {label}: el canal no es afiliado ni partner.");
                1
            }
            Err(error) => {
                tracing::error!(
                    "[TwitchEventSub] No se pudo suscribir a {label}. Reconecta Twitch y acepta el scope {scope}: {error:#}"
                );
                2
            }
        }
    }))
    .await;
    if !is_current(socket) {
        return;
    }
    let failed = results.iter().filter(|r| **r == 2).count();
    let not_applicable = results.iter().filter(|r| **r == 1).count();
    if failed > 0 && failed + not_applicable == total {
        // Without any subscription Twitch closes the session: tried again
        terminate(
            socket,
            json!({ "error": tr!("app.desktop.twitch.twitchDidntAcceptTheSubscriptionToThe") }),
        );
        return;
    }
    let account = user.clone();
    let session = session_id.to_string();
    tokio::spawn(async move {
        subscribe_moderation(socket, &account, &session).await;
        subscribe_shield_mode(socket, &account, &session).await;
    });
    STATE.lock().unwrap().attempts = 0;
    set_health(json!({
        "state": if failed > 0 { "error" } else { "online" },
        "text": if failed > 0 {
            tr!("app.desktop.twitch.ofSubscriptionsMissing", failed = failed, total = total - not_applicable)
        } else {
            tr!("app.desktop.kick.receivingEvents").into()
        },
        "error": if failed > 0 { Some(tr!("app.desktop.twitch.reconnectTheTwitchAccountAndAcceptAll")) } else { None },
        "retryAt": null,
    }));
}

fn automod_held(event: &Value) {
    let text = |key: &str| match event.get(key) {
        None | Some(Value::Null) => None,
        Some(v) => Some(js::string(v)),
    };
    let (Some(id), Some(user_id)) = (
        text("message_id").filter(|v| !v.is_empty()),
        text("user_id").filter(|v| !v.is_empty()),
    ) else {
        return;
    };
    let message = match event.get("message") {
        Some(Value::String(text)) => text.clone(),
        Some(message) => js::string_or(message.get("text"), ""),
        None => String::new(),
    };
    let held_at = event
        .get("held_at")
        .and_then(Value::as_str)
        .filter(|at| !at.is_empty())
        .and_then(js::parse_date)
        .unwrap_or_else(db::now_ms);
    let held = js::compact(json!({
        "id": id,
        "platform": "Twitch",
        "user": {
            "id": user_id,
            "username": text("user_login").or_else(|| text("user_name")).unwrap_or_else(|| "unknown".into()),
            "displayName": text("user_name").or_else(|| text("user_login")).unwrap_or_else(|| "Unknown".into()),
        },
        "message": message,
        "heldAt": held_at,
        "level": js::number_or(event.get("level"), 0.0),
        "category": event.get("category"),
    }));
    ws::publish(msg::AUTOMOD_HELD, held);
}

// ── The events (server/modules/twitch/services/TwitchEventProcessor.ts) ─────────────────────────────────────────────

fn redemption_status(status: Option<&Value>) -> &'static str {
    match status.and_then(Value::as_str) {
        Some("fulfilled") => "fulfilled",
        Some("canceled") => "canceled",
        _ => "pending",
    }
}

async fn process_event(kind: &str, event: Value, broadcaster: &str) {
    if event.is_null() {
        return;
    }
    match kind {
        "channel.channel_points_custom_reward_redemption.add" => redemption(&event).await,
        "channel.channel_points_custom_reward_redemption.update" => {
            redemptions::update_status(
                TWITCH,
                &js::string_or(event.get("id"), "undefined"),
                redemption_status(event.get("status")),
            );
        }
        "channel.chat.notification" => notification(&event, broadcaster).await,
        _ => {}
    }
}

async fn redemption(event: &Value) {
    let reward = event.get("reward").cloned().unwrap_or(Value::Null);
    let reward_id = js::string_or(reward.get("id"), "");
    let status = redemption_status(event.get("status"));
    // The ones that skip the queue arrive completed: nothing to manage
    let manageable = status == "pending" && is_manageable_reward(&reward_id).await;
    let login = event.get("user_login").filter(|v| !v.is_null());
    redemptions::record(
        TWITCH,
        redemptions::Event {
            redemption: json!({
                "id": js::string_or(event.get("id"), "undefined"),
                "rewardId": reward_id,
                "rewardTitle": js::string_or(reward.get("title"), tr!("app.desktop.kick.reward")),
                "cost": js::number_or(reward.get("cost"), 0.0),
                "status": status,
                "manageable": manageable,
            }),
            user: json!({
                "id": js::string_or(event.get("user_id"), "undefined"),
                "username": js::string_or(login, ""),
                "displayName": js::string_or(event.get("user_name").filter(|v| !v.is_null()).or(login), ""),
            }),
            message: js::string_or(event.get("user_input"), ""),
            redeemed_at: event
                .get("redeemed_at")
                .and_then(Value::as_str)
                .filter(|at| !at.is_empty())
                .and_then(js::parse_date)
                .unwrap_or_else(db::now_ms),
            color: None,
        },
    );
}

/// The tiers of the bits, from the highest: each one has its GIF in public/bits (`<tier>.gif`).
const BIT_TIERS: [u64; 6] = [100_000, 10_000, 5_000, 1_000, 100, 1];

/// The GIF of the tier a cheer of `bits` reaches (public/bits, served with the page).
fn bits_image(bits: u64) -> String {
    let tier = BIT_TIERS
        .iter()
        .copied()
        .find(|tier| bits >= *tier)
        .unwrap_or(1);
    format!("/bits/{tier}.gif")
}

/// A cheer (`Cheer20`, or any other cheermote) as the bit of its tier and the number beside it; `None` if `fragment`
/// isn't one.
pub fn cheer_fragments(fragment: &Value) -> Option<[Value; 2]> {
    if fragment.get("type").and_then(Value::as_str) != Some("cheermote") {
        return None;
    }
    let bits = fragment
        .pointer("/cheermote/bits")
        .and_then(Value::as_u64)?;
    Some([
        json!({ "type": "emote", "id": format!("bits-{bits}"), "text": fragment.get("text"), "imageUrl": bits_image(bits) }),
        json!({ "type": "text", "text": bits.to_string() }),
    ])
}

/// The fragments of a Twitch message (EventSub) as the ones of the chat: emotes with their image and the cheers as
/// the bit of their tier with the number.
pub fn map_fragments(fragments: Option<&Value>) -> Vec<Value> {
    fragments
        .and_then(Value::as_array)
        .map(|fragments| {
            fragments
                .iter()
                .flat_map(|fragment| {
                    if let Some(cheer) = cheer_fragments(fragment) {
                        return cheer.to_vec();
                    }
                    let emote = fragment
                        .pointer("/emote/id")
                        .filter(|id| !id.is_null() && id.as_str() != Some(""));
                    vec![match emote {
                        Some(id) if fragment.get("type").and_then(Value::as_str) == Some("emote") => json!({
                            "type": "emote",
                            "text": fragment.get("text"),
                            "imageUrl": format!("{EMOTES_CDN}/{}/default/dark/3.0", js::string(id)),
                        }),
                        // Mentions are shown as text
                        _ => js::compact(json!({ "type": "text", "text": fragment.get("text") })),
                    }]
                })
                .collect()
        })
        .unwrap_or_default()
}

/// "1000" → "nivel 1"; Prime.
fn tier_label(tier: Option<&Value>, prime: bool) -> String {
    if prime {
        return "Prime".into();
    }
    let tier = js::string_or(tier, "1000");
    let level = tier
        .chars()
        .next()
        .map(|c| c.to_string())
        .and_then(|c| js::number_from_str(&c))
        .filter(|n| *n != 0.0 && !n.is_nan())
        .unwrap_or(1.0);
    tr!("app.desktop.notice.tier", level = js::format_number(level))
}

/// The notice of channel.chat.notification, as the chat of Twitch shows it. None for the ones not shown.
/// Its texts are in the language of the user.
fn describe_notification(event: &Value) -> Option<Value> {
    let get = |value: &Value, key: &str| value.get(key).filter(|v| !v.is_null()).cloned();
    let text = |value: &Value, key: &str| get(value, key).map(|v| js::string(&v));
    let number = |value: &Value, key: &str, fallback: f64| {
        get(value, key)
            .and_then(|v| js::number(&v))
            .unwrap_or(if get(value, key).is_some() {
                f64::NAN
            } else {
                fallback
            })
    };
    let truthy = |value: &Value, key: &str| match value.get(key) {
        None | Some(Value::Null) | Some(Value::Bool(false)) => false,
        Some(Value::String(s)) => !s.is_empty(),
        Some(Value::Number(n)) => n.as_f64() != Some(0.0),
        _ => true,
    };
    let name = if truthy(event, "chatter_is_anonymous") {
        tr!("app.desktop.notice.anonymous").to_string()
    } else {
        text(event, "chatter_user_name")
            .or_else(|| text(event, "chatter_user_login"))
            .unwrap_or_else(|| tr!("app.desktop.notice.someone").into())
    };
    // In a shared chat the notices of the other channel arrive as shared_chat_<type>
    let notice = js::string_or(event.get("notice_type"), "");
    let kind = notice
        .strip_prefix("shared_chat_")
        .unwrap_or(&notice)
        .to_string();
    let empty = json!({});
    let data = get(event, &notice)
        .or_else(|| get(event, &kind))
        .unwrap_or(empty);
    let gifter = |data: &Value| {
        if truthy(data, "gifter_is_anonymous") {
            tr!("app.desktop.notice.anonymousGifter").to_string()
        } else {
            text(data, "gifter_user_name")
                .unwrap_or_else(|| tr!("app.desktop.notice.someoneElse").into())
        }
    };
    let amount_or_none = |n: f64| {
        if n == 0.0 || n.is_nan() {
            Value::Null
        } else {
            js::json_number(n)
        }
    };
    let event = match kind.as_str() {
        "sub" => {
            let months = number(&data, "duration_months", 1.0);
            let text = {
                let tier = tier_label(data.get("sub_tier"), truthy(&data, "is_prime"));
                if months > 1.0 {
                    tr_count!(
                        "app.desktop.notice.subMonths",
                        months,
                        name = name,
                        tier = tier
                    )
                } else {
                    tr!("app.desktop.notice.sub", name = name, tier = tier)
                }
            };
            json!({
                "kind": "subscription",
                "text": text,
            })
        }
        "resub" => {
            let cumulative = number(&data, "cumulative_months", 0.0);
            let streak = number(&data, "streak_months", 0.0);
            let text = {
                let mut parts = vec![tr!(
                    "app.desktop.notice.resub",
                    name = name,
                    tier = tier_label(data.get("sub_tier"), truthy(&data, "is_prime"))
                )];
                if cumulative > 1.0 {
                    parts.push(tr_count!("app.desktop.notice.total", cumulative));
                }
                if streak > 1.0 {
                    parts.push(tr_count!("app.desktop.notice.streak", streak));
                }
                parts.join(" ")
            };
            js::compact(json!({
                "kind": "resubscription",
                "text": text,
                "amount": amount_or_none(cumulative),
            }))
        }
        "sub_gift" => {
            // The gifts of a community gift arrive one by one after community_sub_gift: not repeated
            if truthy(&data, "community_gift_id") {
                return None;
            }
            let months = number(&data, "duration_months", 1.0);
            let text = {
                let tier = tier_label(data.get("sub_tier"), false);
                let recipient = text(&data, "recipient_user_name")
                    .or_else(|| text(&data, "recipient_user_login"))
                    .unwrap_or_else(|| tr!("app.desktop.notice.someoneElse").into());
                if months > 1.0 {
                    tr_count!(
                        "app.desktop.notice.giftMonths",
                        months,
                        name = name,
                        tier = tier,
                        recipient = recipient
                    )
                } else {
                    tr!(
                        "app.desktop.notice.gift",
                        name = name,
                        tier = tier,
                        recipient = recipient
                    )
                }
            };
            json!({
                "kind": "gift",
                "text": text,
            })
        }
        "community_sub_gift" => {
            let total = number(&data, "total", 1.0);
            let cumulative = number(&data, "cumulative_total", 0.0);
            let text = {
                let gifts = tr_count!(
                    "app.desktop.notice.communityGift",
                    total,
                    name = name,
                    tier = tier_label(data.get("sub_tier"), false)
                );
                if cumulative > total {
                    format!(
                        "{gifts} {}",
                        tr_count!("app.desktop.notice.giftedTotal", cumulative)
                    )
                } else {
                    gifts
                }
            };
            json!({
                "kind": "community-gift",
                "text": text,
                "amount": js::json_number(total),
            })
        }
        "gift_paid_upgrade" => json!({
            "kind": "subscription",
            "text": tr!("app.desktop.notice.giftUpgrade", name = name, gifter = gifter(&data)),
        }),
        "prime_paid_upgrade" => json!({
            "kind": "subscription",
            "text": tr!("app.desktop.notice.primeUpgrade", name = name, tier = tier_label(data.get("sub_tier"), false)),
        }),
        "pay_it_forward" => json!({
            "kind": "gift",
            "text": tr!("app.desktop.notice.payForward", name = name, gifter = gifter(&data)),
        }),
        "raid" => {
            let viewers = number(&data, "viewer_count", 0.0);
            json!({
                "kind": "raid",
                "text": tr_count!(
                    "app.desktop.notice.raid",
                    viewers,
                    name = text(&data, "user_name").unwrap_or_else(|| name.clone())
                ),
                "amount": js::json_number(viewers),
            })
        }
        "announcement" => {
            json!({ "kind": "announcement", "text": tr!("app.desktop.notice.announcement", name = name) })
        }
        "bits_badge_tier" => {
            let tier = number(&data, "tier", 0.0);
            js::compact(json!({
                "kind": "bits",
                "text": tr!("app.desktop.notice.bitsBadge", name = name, bits = js::local_number(tier)),
                "amount": amount_or_none(tier),
            }))
        }
        "charity_donation" => {
            let amount = match get(&data, "amount") {
                Some(amount) if truthy(&data, "amount") => {
                    let value = amount.get("value").and_then(js::number).unwrap_or(f64::NAN);
                    let places = number(&amount, "decimal_place", 0.0);
                    value / 10f64.powf(places)
                }
                _ => 0.0,
            };
            json!({
                "kind": "other",
                "text": tr!(
                    "app.desktop.notice.donation",
                    name = name,
                    amount = js::local_number(amount),
                    currency = data.pointer("/amount/currency").filter(|c| !c.is_null()).map(js::string).unwrap_or_default(),
                    charity = text(&data, "charity_name").unwrap_or_else(|| tr!("app.desktop.notice.charity").into())
                ),
            })
        }
        "unraid" => return None,
        _ => {
            if !truthy(event, "system_message") {
                return None;
            }
            json!({ "kind": "other", "text": js::string_or(event.get("system_message"), "") })
        }
    };
    Some(event)
}

async fn notification(event: &Value, broadcaster: &str) {
    let Some(description) = describe_notification(event) else {
        return;
    };
    let id = match event.get("message_id") {
        None | Some(Value::Null) => return,
        Some(Value::String(s)) if s.is_empty() => return,
        Some(id) => js::string(id),
    };
    let empty = Vec::new();
    let badges = chat::twitch_badges(
        broadcaster,
        event
            .get("badges")
            .and_then(Value::as_array)
            .unwrap_or(&empty),
    )
    .await;
    let login = event.get("chatter_user_login").filter(|v| !v.is_null());
    let anonymous = event
        .get("chatter_is_anonymous")
        .is_some_and(|v| !v.is_null() && v != &json!(false));
    let fragments: Vec<Value> = map_fragments(event.pointer("/message/fragments"))
        .into_iter()
        .filter(|f| {
            f.get("text")
                .and_then(Value::as_str)
                .is_some_and(|t| !t.trim().is_empty())
                || f.get("type").and_then(Value::as_str) == Some("emote")
        })
        .collect();
    let source = chat::twitch_source(event).await;
    let message = js::compact(json!({
        "id": format!("notification:twitch:{id}"),
        "platform": TWITCH,
        "system": true,
        "user": js::compact(json!({
            "id": js::string_or(event.get("chatter_user_id"), ""),
            "username": js::string_or(login, ""),
            "displayName": if anonymous {
                tr!("app.desktop.twitch.anonymous").to_string()
            } else {
                js::string_or(event.get("chatter_user_name").filter(|v| !v.is_null()).or(login), "")
            },
            "color": event.get("color").filter(|c| c.as_str().is_some_and(|c| !c.is_empty())),
        })),
        "timestamp": db::now_ms(),
        "badges": badges,
        "event": description,
        "fragments": fragments,
        "source": source,
    }));
    chat::publish(message);
}

// ── Rewards and moderation ───────────────────────────────────────────────────────────────────────────────────────────

/// If Wavyn can complete or reject the redemptions of the reward: Twitch only lets with the rewards created by the same
/// Client ID. Asked again if the reward isn't in the list (it can be new).
pub async fn is_manageable_reward(reward_id: &str) -> bool {
    let cached = STATE.lock().unwrap().manageable.clone();
    let fresh = cached
        .as_ref()
        .is_some_and(|(ids, at)| db::now_ms() - at <= 60_000 && ids.contains(reward_id));
    if fresh {
        return true;
    }
    let ids = async {
        let user = authenticated_user().await?;
        let endpoint = format!(
            "/channel_points/custom_rewards?{}",
            query(&[
                ("broadcaster_id", &user.id),
                ("only_manageable_rewards", "true")
            ])
        );
        let response = request(Method::GET, &endpoint, None).await?;
        anyhow::Ok(
            response
                .get("data")
                .and_then(Value::as_array)
                .map(|rewards| {
                    rewards
                        .iter()
                        .map(|r| js::string_or(r.get("id"), ""))
                        .collect()
                })
                .unwrap_or_default(),
        )
    }
    .await
    .unwrap_or_else(|error| {
        // Without channel:manage:redemptions (or a channel without points): none can be managed
        if !is_not_affiliate_error(&error) {
            tracing::warn!(
                "[TwitchRedemptions] No se pudieron obtener las recompensas gestionables: {error:#}"
            );
        }
        HashSet::new()
    });
    let manageable = ids.contains(reward_id);
    STATE.lock().unwrap().manageable = Some((ids, db::now_ms()));
    manageable
}

/// The rewards of the channel (all of them) for the variants of the points alert.
pub async fn list_rewards() -> anyhow::Result<Vec<Value>> {
    let user = authenticated_user().await?;
    let endpoint = format!(
        "/channel_points/custom_rewards?{}",
        query(&[("broadcaster_id", &user.id)])
    );
    let response = request(Method::GET, &endpoint, None).await?;
    Ok(response
        .get("data")
        .and_then(Value::as_array)
        .map(|rewards| {
            rewards
                .iter()
                .map(|r| json!({ "id": r.get("id"), "title": r.get("title"), "cost": r.get("cost") }))
                .collect()
        })
        .unwrap_or_default())
}

/// CANCELED gives the points back to the user. Requires channel:manage:redemptions.
pub async fn update_redemption_status(
    reward_id: &str,
    redemption_id: &str,
    status: &str,
) -> anyhow::Result<()> {
    let user = authenticated_user().await?;
    let endpoint = format!(
        "/channel_points/custom_rewards/redemptions?{}",
        query(&[
            ("broadcaster_id", &user.id),
            ("reward_id", reward_id),
            ("id", redemption_id)
        ])
    );
    request(Method::PATCH, &endpoint, Some(json!({ "status": status }))).await?;
    Ok(())
}

pub async fn resolve_held_automod(message_id: &str, action: &str) -> anyhow::Result<()> {
    let moderator = authenticated_user().await?;
    request(
        Method::POST,
        "/moderation/automod/message",
        Some(json!({ "user_id": moderator.id, "msg_id": message_id, "action": action })),
    )
    .await?;
    Ok(())
}

fn required(value: &str, message: &str) -> anyhow::Result<()> {
    if value.trim().is_empty() {
        anyhow::bail!("{message}");
    }
    Ok(())
}

fn id_required() -> &'static str {
    tr!("desktop.api.theMessageIdentifierIsRequired")
}
fn user_required() -> &'static str {
    tr!("desktop.api.theUserIdentifierIsRequired")
}

pub async fn delete_message(message_id: &str) -> anyhow::Result<()> {
    required(message_id, id_required())?;
    let user = authenticated_user().await?;
    let endpoint = format!(
        "/moderation/chat?{}",
        query(&[
            ("broadcaster_id", &user.id),
            ("moderator_id", &user.id),
            ("message_id", message_id)
        ])
    );
    request(Method::DELETE, &endpoint, None).await?;
    Ok(())
}

pub async fn timeout_user(
    user_id: &str,
    duration: f64,
    reason: Option<&str>,
) -> anyhow::Result<Value> {
    required(user_id, user_required())?;
    if duration.fract() != 0.0 || !(1.0..=1_209_600.0).contains(&duration) {
        anyhow::bail!(tr!("desktop.twitch.theTimeoutMustLastBetween1Second"));
    }
    suspend_user(user_id, Some(duration as i64), reason).await
}

pub async fn ban_user(user_id: &str, reason: Option<&str>) -> anyhow::Result<Value> {
    required(user_id, user_required())?;
    suspend_user(user_id, None, reason).await
}

async fn suspend_user(
    user_id: &str,
    duration: Option<i64>,
    reason: Option<&str>,
) -> anyhow::Result<Value> {
    let moderator = authenticated_user().await?;
    let endpoint = format!(
        "/moderation/bans?{}",
        query(&[
            ("broadcaster_id", &moderator.id),
            ("moderator_id", &moderator.id)
        ])
    );
    let mut data = json!({ "user_id": user_id });
    if let Some(duration) = duration {
        data["duration"] = json!(duration);
    }
    if let Some(reason) = reason.map(str::trim).filter(|r| !r.is_empty()) {
        data["reason"] = json!(reason);
    }
    let response = request(Method::POST, &endpoint, Some(json!({ "data": data }))).await?;
    first(&response).cloned().ok_or_else(|| {
        anyhow::anyhow!(tr!(
            "app.desktop.twitch.twitchDidntReturnInformationAboutTheSuspension"
        ))
    })
}

/// Removes the ban or the timeout of a user.
pub async fn unban_user(user_id: &str) -> anyhow::Result<()> {
    required(user_id, user_required())?;
    let moderator = authenticated_user().await?;
    let endpoint = format!(
        "/moderation/bans?{}",
        query(&[
            ("broadcaster_id", &moderator.id),
            ("moderator_id", &moderator.id),
            ("user_id", user_id)
        ])
    );
    request(Method::DELETE, &endpoint, None).await?;
    Ok(())
}

/// Deletes every message of the chat.
pub async fn clear_chat() -> anyhow::Result<()> {
    let moderator = authenticated_user().await?;
    let endpoint = format!(
        "/moderation/chat?{}",
        query(&[
            ("broadcaster_id", &moderator.id),
            ("moderator_id", &moderator.id)
        ])
    );
    request(Method::DELETE, &endpoint, None).await?;
    Ok(())
}

/// The id of a user of Twitch by their name (login).
pub async fn user_id_of(login: &str) -> anyhow::Result<Option<String>> {
    let response = request(
        Method::GET,
        &format!("/users?{}", query(&[("login", &login.to_lowercase())])),
        None,
    )
    .await?;
    Ok(first(&response)
        .and_then(|u| u.get("id"))
        .and_then(Value::as_str)
        .map(String::from))
}

pub async fn warn_user(user_id: &str, reason: &str) -> anyhow::Result<()> {
    required(user_id, user_required())?;
    required(reason, tr!("desktop.api.youMustEnterTheReasonForThe"))?;
    let moderator = authenticated_user().await?;
    let endpoint = format!(
        "/moderation/warnings?{}",
        query(&[
            ("broadcaster_id", &moderator.id),
            ("moderator_id", &moderator.id)
        ])
    );
    request(
        Method::POST,
        &endpoint,
        Some(json!({ "data": { "user_id": user_id, "reason": reason.trim() } })),
    )
    .await?;
    Ok(())
}

/// The message pinned now in the chat of the channel (or null).
pub async fn pinned_message() -> anyhow::Result<Value> {
    let moderator = authenticated_user().await?;
    let endpoint = format!(
        "/chat/pins?{}",
        query(&[
            ("broadcaster_id", &moderator.id),
            ("moderator_id", &moderator.id)
        ])
    );
    let response = request(Method::GET, &endpoint, None).await?;
    Ok(match first(&response) {
        None => Value::Null,
        Some(pinned) => json!({
            "messageId": pinned.get("message_id"),
            "text": js::string_or(pinned.pointer("/message/text"), ""),
            "senderName": pinned.get("sender_user_name"),
            "endsAt": pinned.get("ends_at").cloned().unwrap_or(Value::Null),
        }),
    })
}

/// Pins a message: without a duration, until the stream ends; with one, between 30 seconds and 30 minutes.
pub async fn pin_message(message_id: &str, duration: Option<f64>) -> anyhow::Result<()> {
    required(message_id, id_required())?;
    if let Some(duration) = duration
        && (duration.fract() != 0.0 || !(30.0..=1800.0).contains(&duration))
    {
        anyhow::bail!(tr!("desktop.twitch.theDurationMustBeBetween30Seconds"));
    }
    let moderator = authenticated_user().await?;
    let seconds = duration.map(|d| (d as i64).to_string());
    let mut params = vec![
        ("broadcaster_id", moderator.id.as_str()),
        ("moderator_id", moderator.id.as_str()),
        ("message_id", message_id),
    ];
    if let Some(seconds) = &seconds {
        params.push(("duration_seconds", seconds));
    }
    request(Method::PUT, &format!("/chat/pins?{}", query(&params)), None).await?;
    Ok(())
}

pub async fn unpin_message(message_id: &str) -> anyhow::Result<()> {
    required(message_id, id_required())?;
    let moderator = authenticated_user().await?;
    let endpoint = format!(
        "/chat/pins?{}",
        query(&[
            ("broadcaster_id", &moderator.id),
            ("moderator_id", &moderator.id),
            ("message_id", message_id)
        ])
    );
    request(Method::DELETE, &endpoint, None).await?;
    Ok(())
}

/// Sends a new message to the chat with the connected account and pins it.
pub async fn send_pinned_message(text: &str, duration: Option<f64>) -> anyhow::Result<()> {
    let id = send_message(text, None).await?;
    pin_message(&id, duration).await
}

// ── The information of the stream ────────────────────────────────────────────────────────────────────────────────────

/// The permission to change the title and the category, asked since 1.7.28 (checked first: a request without it would
/// disconnect the account).
const BROADCAST_SCOPE: &str = "channel:manage:broadcast";
/// Where the streamer changes them in Twitch.
pub const STREAM_MANAGER_URL: &str = "https://dashboard.twitch.tv/stream-manager";
pub const MAX_TITLE: usize = 140;

async fn can_edit_stream() -> anyhow::Result<bool> {
    Ok(granted_scopes().await?.iter().any(|s| s == BROADCAST_SCOPE))
}

/// The title and the category of the channel, or `needsReconnect` without the permission.
pub async fn stream_info() -> anyhow::Result<Value> {
    if !can_edit_stream().await? {
        return Ok(json!({ "needsReconnect": true }));
    }
    let user = authenticated_user().await?;
    let channels = request(
        Method::GET,
        &format!("/channels?{}", query(&[("broadcaster_id", &user.id)])),
        None,
    )
    .await?;
    let channel = first(&channels);
    let text = |key: &str| {
        channel
            .and_then(|c| c.get(key))
            .and_then(Value::as_str)
            .filter(|v| !v.is_empty())
    };
    Ok(json!({
        "title": text("title"),
        "category": text("game_id").map(|id| json!({ "id": id, "name": text("game_name") })),
        "tags": channel.and_then(|c| c.get("tags")).cloned().unwrap_or_else(|| json!([])),
    }))
}

/// When the stream of the connected channel started (ms), or None if it isn't live.
pub async fn stream_started_at() -> anyhow::Result<Option<i64>> {
    let user = authenticated_user().await?;
    let streams = request(
        Method::GET,
        &format!("/streams?{}", query(&[("user_id", &user.id)])),
        None,
    )
    .await?;
    Ok(first(&streams)
        .and_then(|stream| stream.get("started_at"))
        .and_then(Value::as_str)
        .and_then(js::parse_date))
}

/// How many are watching the stream of the connected channel, or None if it isn't live.
pub async fn viewers() -> anyhow::Result<super::viewers::Live> {
    let user = authenticated_user().await?;
    let streams = request(
        Method::GET,
        &format!("/streams?{}", query(&[("user_id", &user.id)])),
        None,
    )
    .await?;
    Ok(first(&streams)
        .map(|stream| super::viewers::Viewers(stream.get("viewer_count").and_then(Value::as_i64))))
}

/// To see who is in the chat, asked since 1.15.0.
const CHATTERS_SCOPE: &str = "moderator:read:chatters";

/// The ids of a list of users of the channel (its moderators or its VIPs). Empty if it can't be known: the list of who is
/// in the chat is still worth it.
async fn members(path: &str, scope: &str) -> HashSet<String> {
    let load = async {
        let mut ids = HashSet::new();
        if !has_scope(scope).await? {
            return Ok(ids);
        }
        let base = format!(
            "{path}?{}&first=100",
            query(&[("broadcaster_id", &authenticated_user().await?.id)])
        );
        let mut after: Option<String> = None;
        for _ in 0..10 {
            let endpoint = match &after {
                Some(cursor) => format!("{base}&{}", query(&[("after", cursor)])),
                None => base.clone(),
            };
            let response = request(Method::GET, &endpoint, None).await?;
            ids.extend(
                response
                    .get("data")
                    .and_then(Value::as_array)
                    .into_iter()
                    .flatten()
                    .map(|user| js::string_or(user.get("user_id"), "")),
            );
            after = response
                .pointer("/pagination/cursor")
                .and_then(Value::as_str)
                .filter(|c| !c.is_empty())
                .map(String::from);
            if after.is_none() {
                break;
            }
        }
        anyhow::Ok(ids)
    };
    load.await.unwrap_or_else(|e| {
        tracing::warn!("[Viewers] {path}: {e:#}");
        HashSet::new()
    })
}

/// Who is in the chat of the channel, also without writing, and what they are in it, or `needsReconnect` without the
/// permission.
pub async fn chatters() -> anyhow::Result<Value> {
    if !has_scope(CHATTERS_SCOPE).await? {
        return Ok(json!({ "needsReconnect": true }));
    }
    let own = authenticated_user().await?.id;
    let (chatters, moderators, vips) = tokio::join!(
        load_chatters(),
        members("/moderation/moderators", "channel:manage:moderators"),
        members("/channels/vips", "channel:manage:vips"),
    );
    let (mut users, total) = chatters?;
    for user in &mut users {
        let id = user["id"].as_str().unwrap_or_default();
        let role = if id == own {
            "broadcaster"
        } else if moderators.contains(id) {
            "moderator"
        } else if vips.contains(id) {
            "vip"
        } else {
            continue;
        };
        user["role"] = json!(role);
    }
    Ok(json!({ "users": users, "total": total }))
}

async fn load_chatters() -> anyhow::Result<(Vec<Value>, i64)> {
    let base = format!("/chat/chatters?{}&first=1000", own_moderation().await?);
    let mut users = Vec::new();
    let mut total = 0;
    let mut after: Option<String> = None;
    // At most 5000: nobody reads a longer list
    for _ in 0..5 {
        let endpoint = match &after {
            Some(cursor) => format!("{base}&{}", query(&[("after", cursor)])),
            None => base.clone(),
        };
        let response = request(Method::GET, &endpoint, None).await?;
        total = response
            .get("total")
            .and_then(Value::as_i64)
            .unwrap_or(total);
        users.extend(
            response
                .get("data")
                .and_then(Value::as_array)
                .into_iter()
                .flatten()
                .map(|user| {
                    json!({
                        "id": js::string_or(user.get("user_id"), ""),
                        "username": js::string_or(user.get("user_login"), ""),
                        "displayName": js::string_or(user.get("user_name"), ""),
                    })
                }),
        );
        after = response
            .pointer("/pagination/cursor")
            .and_then(Value::as_str)
            .filter(|c| !c.is_empty())
            .map(String::from);
        if after.is_none() {
            break;
        }
    }
    Ok((users, total))
}

/// Changes the title, the category (the id of a category of search_categories) and/or the tags (an empty list removes
/// them).
pub async fn update_stream_info(
    title: Option<&str>,
    category: Option<&str>,
    tags: Option<&[String]>,
) -> anyhow::Result<()> {
    if !can_edit_stream().await? {
        return Err(auth_error(tr!(
            "app.desktop.twitch.toChangeTheTitleOrTheCategory"
        )));
    }
    let user = authenticated_user().await?;
    let mut body = Map::new();
    if let Some(title) = title {
        body.insert("title".into(), json!(title));
    }
    if let Some(category) = category {
        body.insert("game_id".into(), json!(category));
    }
    if let Some(tags) = tags {
        body.insert("tags".into(), json!(tags));
    }
    request(
        Method::PATCH,
        &format!("/channels?{}", query(&[("broadcaster_id", &user.id)])),
        Some(Value::Object(body)),
    )
    .await?;
    Ok(())
}

/// The categories of Twitch whose name has that text: id, name and image.
pub async fn search_categories(text: &str) -> anyhow::Result<Vec<Value>> {
    let response = request(
        Method::GET,
        &format!(
            "/search/categories?{}",
            query(&[("query", text), ("first", "20")])
        ),
        None,
    )
    .await?;
    Ok(response
        .get("data")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .map(|c| {
            json!({
                "id": c.get("id"),
                "name": c.get("name"),
                "image": c.get("box_art_url")
                    .and_then(Value::as_str)
                    .map(|url| url.replace("{width}", "52").replace("{height}", "72")),
            })
        })
        .collect())
}

/// The emotes of the channel and the global ones, for the picker of the Multi Chat.
pub async fn emotes() -> anyhow::Result<Value> {
    let id = own_id().await?;
    let channel_path = format!("/chat/emotes?{}", query(&[("broadcaster_id", &id)]));
    let (channel, global) = tokio::try_join!(
        request(Method::GET, &channel_path, None),
        request(Method::GET, "/chat/emotes/global", None)
    )?;
    Ok(json!({ "channel": emote_list(&channel), "global": emote_list(&global) }))
}

fn emote_list(answer: &Value) -> Vec<Value> {
    answer["data"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|emote| {
            let id = emote["id"].as_str()?;
            Some(json!({
                "id": id,
                "name": emote["name"].as_str()?,
                "imageUrl": format!("https://static-cdn.jtvnw.net/emoticons/v2/{id}/default/dark/2.0"),
            }))
        })
        .collect()
}

// ── The modes of the chat ───────────────────────────────────────────────────────────────────────────────────────────

/// The permissions to see and change the modes of the chat, asked since 1.7.28: without them, the account is asked to
/// be connected again (a request without them would disconnect it).
const CHAT_MODES_SCOPES: [&str; 2] = [
    "moderator:manage:chat_settings",
    "moderator:manage:shield_mode",
];
/// The limits of Twitch: seconds of the slow mode and minutes of the followers-only mode.
const SLOW_SECONDS: std::ops::RangeInclusive<i64> = 3..=120;
const MAX_FOLLOWER_MINUTES: i64 = 129_600;
const CHAT_MODE_SWITCHES: [(&str, &str); 3] = [
    ("subscribers", "subscriber_mode"),
    ("emotes", "emote_mode"),
    ("unique", "unique_chat_mode"),
];

/// The modes of the chat (shared/models/ChatModes.ts) from the settings of Helix: null, a mode that is off.
fn parse_chat_modes(settings: Option<&Value>) -> Value {
    let flag = |key: &str| {
        settings
            .and_then(|s| s.get(key))
            .and_then(Value::as_bool)
            .unwrap_or(false)
    };
    let limit = |mode: &str, value: &str| {
        if flag(mode) {
            json!(
                settings
                    .and_then(|s| s.get(value))
                    .and_then(Value::as_i64)
                    .unwrap_or(0)
            )
        } else {
            Value::Null
        }
    };
    json!({
        "slow": limit("slow_mode", "slow_mode_wait_time"),
        "followers": limit("follower_mode", "follower_mode_duration"),
        "subscribers": flag("subscriber_mode"),
        "emotes": flag("emote_mode"),
        "unique": flag("unique_chat_mode"),
    })
}

/// The body of the PATCH of Helix with the modes that change: a number in its limits or null to turn it off.
pub fn chat_modes_patch(changes: &Value) -> anyhow::Result<Value> {
    let mut patch = Map::new();
    let mut limit = |key: &str,
                     mode: &str,
                     value: &str,
                     valid: &dyn Fn(i64) -> bool,
                     error: &str| {
        match changes.get(key) {
            None => Ok(()),
            Some(Value::Null) => {
                patch.insert(mode.into(), json!(false));
                Ok(())
            }
            Some(number) => match number.as_i64().filter(|n| valid(*n)) {
                Some(n) => {
                    patch.insert(mode.into(), json!(true));
                    patch.insert(value.into(), json!(n));
                    Ok(())
                }
                None => Err(anyhow::anyhow!(error.to_string())),
            },
        }
    };
    limit(
        "slow",
        "slow_mode",
        "slow_mode_wait_time",
        &|n| SLOW_SECONDS.contains(&n),
        tr!("app.desktop.twitch.slowModeMustBeBetween3And"),
    )?;
    limit(
        "followers",
        "follower_mode",
        "follower_mode_duration",
        &|n| (0..=MAX_FOLLOWER_MINUTES).contains(&n),
        tr!("desktop.twitch.theFollowerTimeCantBeLongerThan"),
    )?;
    for (key, mode) in CHAT_MODE_SWITCHES {
        match changes.get(key) {
            None => {}
            Some(Value::Bool(on)) => {
                patch.insert(mode.into(), json!(on));
            }
            Some(_) => anyhow::bail!(tr!("desktop.twitch.theChatModeIsNotValid")),
        }
    }
    if patch.is_empty() {
        anyhow::bail!(tr!("desktop.api.thereIsNothingToChange"));
    }
    Ok(Value::Object(patch))
}

/// The query of the requests of the moderator (the connected account) in their own channel.
async fn own_channel() -> anyhow::Result<Option<String>> {
    let scopes = granted_scopes().await?;
    if !CHAT_MODES_SCOPES
        .iter()
        .all(|s| scopes.iter().any(|g| g == s))
    {
        return Ok(None);
    }
    let user = authenticated_user().await?;
    Ok(Some(query(&[
        ("broadcaster_id", &user.id),
        ("moderator_id", &user.id),
    ])))
}

/// The modes of the chat and the shield mode, or `needsReconnect` without the permissions.
pub async fn chat_modes() -> anyhow::Result<Value> {
    let Some(params) = own_channel().await? else {
        return Ok(json!({ "needsReconnect": true }));
    };
    let settings = request(Method::GET, &format!("/chat/settings?{params}"), None).await?;
    let shield = request(
        Method::GET,
        &format!("/moderation/shield_mode?{params}"),
        None,
    )
    .await?;
    Ok(json!({
        "needsReconnect": false,
        "modes": parse_chat_modes(first(&settings)),
        "shield": first(&shield)
            .and_then(|s| s.get("is_active"))
            .and_then(Value::as_bool)
            .unwrap_or(false),
    }))
}

/// Changes the modes of the patch (chat_modes_patch) and returns them all as they are now.
pub async fn update_chat_modes(patch: Value) -> anyhow::Result<Value> {
    let Some(params) = own_channel().await? else {
        return Err(auth_error(reconnect_for_modes()));
    };
    let settings = request(
        Method::PATCH,
        &format!("/chat/settings?{params}"),
        Some(patch),
    )
    .await?;
    Ok(parse_chat_modes(first(&settings)))
}

/// Turns the shield mode on or off: the restrictions the channel has prepared in Twitch.
pub async fn set_shield_mode(active: bool) -> anyhow::Result<()> {
    let Some(params) = own_channel().await? else {
        return Err(auth_error(reconnect_for_modes()));
    };
    request(
        Method::PUT,
        &format!("/moderation/shield_mode?{params}"),
        Some(json!({ "is_active": active })),
    )
    .await?;
    Ok(())
}

fn reconnect_for_modes() -> &'static str {
    tr!("app.desktop.twitch.toChangeTheChatModesReconnectTwitch")
}

/// Sends a message to the chat with the connected account (as a reply to `reply_to`). Requires user:write:chat.
/// Fails, without asking Twitch, if the account lacks the permission: a request without it would disconnect the account.
/// The accounts connected before Wavyn asked for it have to connect again.
async fn require_scope(scope: &str) -> anyhow::Result<()> {
    if granted_scopes().await?.iter().any(|s| s == scope) {
        return Ok(());
    }
    anyhow::bail!(tr!(
        "app.desktop.twitch.reconnectTheTwitchAccountInWavynTo",
        scope = scope
    ))
}

/// The id of a channel by its name, or an error if it doesn't exist.
async fn channel_id_of(login: &str) -> anyhow::Result<String> {
    let login = login.trim_start_matches('@');
    user_id_of(login).await?.ok_or_else(|| {
        anyhow::anyhow!(tr!(
            "app.desktop.twitch.thereIsNoTwitchChannelCalled",
            login = login
        ))
    })
}

/// Recommends another channel in the chat (a shoutout). Twitch allows one every 2 minutes.
pub async fn shoutout(login: &str) -> anyhow::Result<()> {
    require_scope("moderator:manage:shoutouts").await?;
    let user = authenticated_user().await?;
    let to = channel_id_of(login).await?;
    let endpoint = format!(
        "/chat/shoutouts?{}",
        query(&[
            ("from_broadcaster_id", &user.id),
            ("to_broadcaster_id", &to),
            ("moderator_id", &user.id)
        ])
    );
    request(Method::POST, &endpoint, None).await?;
    Ok(())
}

/// Marks the current moment of the stream (to find it when editing the video). Only while live.
pub async fn create_marker(description: Option<&str>) -> anyhow::Result<()> {
    require_scope(BROADCAST_SCOPE).await?;
    let user = authenticated_user().await?;
    let mut body = json!({ "user_id": user.id });
    if let Some(description) = description.map(str::trim).filter(|d| !d.is_empty()) {
        if description.chars().count() > 140 {
            anyhow::bail!(tr!("desktop.twitch.theMarkerNoteCantBeLongerThan"));
        }
        body["description"] = json!(description);
    }
    request(Method::POST, "/streams/markers", Some(body)).await?;
    Ok(())
}

/// The lengths of an ad break that Twitch accepts.
pub const COMMERCIAL_LENGTHS: [i64; 6] = [30, 60, 90, 120, 150, 180];

/// Starts an ad break of that many seconds. Only while live.
pub async fn start_commercial(length: i64) -> anyhow::Result<()> {
    if !COMMERCIAL_LENGTHS.contains(&length) {
        anyhow::bail!(tr!("desktop.twitch.theAdBreakMustLast3060"));
    }
    require_scope("channel:edit:commercial").await?;
    let user = authenticated_user().await?;
    request(
        Method::POST,
        "/channels/commercial",
        Some(json!({ "broadcaster_id": user.id, "length": length })),
    )
    .await?;
    Ok(())
}

const RAIDS_SCOPE: &str = "channel:manage:raids";

/// Starts a raid to another channel: Twitch sends the viewers after 90 seconds, or when it is done in Twitch.
pub async fn start_raid(login: &str) -> anyhow::Result<()> {
    require_scope(RAIDS_SCOPE).await?;
    let user = authenticated_user().await?;
    let to = channel_id_of(login).await?;
    let endpoint = format!(
        "/raids?{}",
        query(&[
            ("from_broadcaster_id", &user.id),
            ("to_broadcaster_id", &to)
        ])
    );
    request(Method::POST, &endpoint, None).await?;
    Ok(())
}

pub async fn cancel_raid() -> anyhow::Result<()> {
    require_scope(RAIDS_SCOPE).await?;
    let user = authenticated_user().await?;
    let endpoint = format!("/raids?{}", query(&[("broadcaster_id", &user.id)]));
    request(Method::DELETE, &endpoint, None).await?;
    Ok(())
}

/// Makes a user VIP of the channel, or takes it away.
pub async fn set_vip(user_id: &str, vip: bool) -> anyhow::Result<()> {
    required(user_id, user_required())?;
    require_scope("channel:manage:vips").await?;
    let user = authenticated_user().await?;
    let endpoint = format!(
        "/channels/vips?{}",
        query(&[("broadcaster_id", &user.id), ("user_id", user_id)])
    );
    let method = if vip { Method::POST } else { Method::DELETE };
    request(method, &endpoint, None).await?;
    Ok(())
}

/// Makes a user moderator of the channel, or takes it away.
pub async fn set_moderator(user_id: &str, moderator: bool) -> anyhow::Result<()> {
    required(user_id, user_required())?;
    require_scope("channel:manage:moderators").await?;
    let user = authenticated_user().await?;
    let endpoint = format!(
        "/moderation/moderators?{}",
        query(&[("broadcaster_id", &user.id), ("user_id", user_id)])
    );
    let method = if moderator {
        Method::POST
    } else {
        Method::DELETE
    };
    request(method, &endpoint, None).await?;
    Ok(())
}

/// Creates a clip of the last seconds of the stream: its address. Only while live.
pub async fn create_clip() -> anyhow::Result<String> {
    require_scope("clips:edit").await?;
    let user = authenticated_user().await?;
    let endpoint = format!("/clips?{}", query(&[("broadcaster_id", &user.id)]));
    let response = request(Method::POST, &endpoint, None).await?;
    let id = first(&response)
        .and_then(|c| c.get("id"))
        .and_then(Value::as_str)
        .ok_or_else(|| anyhow::anyhow!(tr!("desktop.twitch.twitchDidntCreateTheClip")))?;
    Ok(format!("https://clips.twitch.tv/{id}"))
}

const UNBAN_SCOPE: &str = "moderator:manage:unban_requests";
const TERMS_SCOPE: &str = "moderator:manage:blocked_terms";

/// The channel and the moderator (the connected account), for the requests of moderation of its own channel.
async fn own_moderation() -> anyhow::Result<String> {
    let user = authenticated_user().await?;
    Ok(query(&[
        ("broadcaster_id", &user.id),
        ("moderator_id", &user.id),
    ]))
}

async fn has_scope(scope: &str) -> anyhow::Result<bool> {
    Ok(granted_scopes().await?.iter().any(|s| s == scope))
}

/// The pending unban requests of the channel (shared/models/UnbanRequest.ts), or `needsReconnect`.
pub async fn unban_requests() -> anyhow::Result<Value> {
    if !has_scope(UNBAN_SCOPE).await? {
        return Ok(json!({ "needsReconnect": true }));
    }
    let endpoint = format!(
        "/moderation/unban_requests?{}&status=pending&first=100",
        own_moderation().await?
    );
    let response = request(Method::GET, &endpoint, None).await?;
    let requests: Vec<Value> = response
        .get("data")
        .and_then(Value::as_array)
        .map(|list| {
            list.iter()
                .map(|r| {
                    json!({
                        "id": js::string_or(r.get("id"), ""),
                        "userId": js::string_or(r.get("user_id"), ""),
                        "userLogin": js::string_or(r.get("user_login"), ""),
                        "userName": js::string_or(r.get("user_name"), ""),
                        "text": js::string_or(r.get("text"), ""),
                        "createdAt": r.get("created_at"),
                    })
                })
                .collect()
        })
        .unwrap_or_default();
    Ok(json!({ "requests": requests }))
}

/// Accepts (unbans the user) or rejects an unban request, with an optional answer for the user.
pub async fn resolve_unban_request(
    id: &str,
    approve: bool,
    resolution: Option<&str>,
) -> anyhow::Result<()> {
    required(id, tr!("desktop.twitch.theUnbanRequestIsMissing"))?;
    require_scope(UNBAN_SCOPE).await?;
    let mut params = vec![
        ("unban_request_id", id),
        ("status", if approve { "approved" } else { "denied" }),
    ];
    let resolution = resolution.map(str::trim).filter(|r| !r.is_empty());
    if let Some(resolution) = resolution {
        params.push(("resolution_text", resolution));
    }
    let endpoint = format!(
        "/moderation/unban_requests?{}&{}",
        own_moderation().await?,
        query(&params)
    );
    request(Method::PATCH, &endpoint, None).await?;
    Ok(())
}

/// The blocked terms of the channel (shared/models/BlockedTerm.ts), or `needsReconnect`.
pub async fn blocked_terms() -> anyhow::Result<Value> {
    if !has_scope(TERMS_SCOPE).await? {
        return Ok(json!({ "needsReconnect": true }));
    }
    let base = format!(
        "/moderation/blocked_terms?{}&first=100",
        own_moderation().await?
    );
    let mut terms = Vec::new();
    let mut after: Option<String> = None;
    // At most 1000: the channels don't have more
    for _ in 0..10 {
        let endpoint = match &after {
            Some(cursor) => format!("{base}&{}", query(&[("after", cursor)])),
            None => base.clone(),
        };
        let response = request(Method::GET, &endpoint, None).await?;
        if let Some(list) = response.get("data").and_then(Value::as_array) {
            terms.extend(list.iter().map(|t| {
                json!({
                    "id": js::string_or(t.get("id"), ""),
                    "text": js::string_or(t.get("text"), ""),
                    "createdAt": t.get("created_at"),
                    "expiresAt": t.get("expires_at"),
                })
            }));
        }
        after = response
            .pointer("/pagination/cursor")
            .and_then(Value::as_str)
            .filter(|c| !c.is_empty())
            .map(String::from);
        if after.is_none() {
            break;
        }
    }
    Ok(json!({ "terms": terms }))
}

/// Blocks a term in the chat (2 to 500 characters; * works as a wildcard).
pub async fn add_blocked_term(text: &str) -> anyhow::Result<()> {
    let text = text.trim();
    if !(2..=500).contains(&text.chars().count()) {
        anyhow::bail!(tr!("desktop.twitch.theTermMustHaveBetween2And"));
    }
    require_scope(TERMS_SCOPE).await?;
    let endpoint = format!("/moderation/blocked_terms?{}", own_moderation().await?);
    request(Method::POST, &endpoint, Some(json!({ "text": text }))).await?;
    Ok(())
}

pub async fn remove_blocked_term(id: &str) -> anyhow::Result<()> {
    required(id, tr!("desktop.twitch.theTermIsMissing"))?;
    require_scope(TERMS_SCOPE).await?;
    let endpoint = format!(
        "/moderation/blocked_terms?{}&{}",
        own_moderation().await?,
        query(&[("id", id)])
    );
    request(Method::DELETE, &endpoint, None).await?;
    Ok(())
}

fn poll_required() -> &'static str {
    tr!("desktop.twitch.thePollOrPredictionIsMissing")
}
const POLLS_SCOPES: [&str; 2] = ["channel:manage:polls", "channel:manage:predictions"];

/// The last poll and the last prediction of the channel (shared/models/Polls.ts), or `needsReconnect` without the
/// permissions.
pub async fn polls() -> anyhow::Result<Value> {
    let scopes = granted_scopes().await?;
    if !POLLS_SCOPES.iter().all(|s| scopes.iter().any(|g| g == s)) {
        return Ok(json!({ "needsReconnect": true }));
    }
    let user = authenticated_user().await?;
    let params = query(&[("broadcaster_id", &user.id), ("first", "1")]);
    let (polls, predictions) = futures_util::future::try_join(
        request(Method::GET, &format!("/polls?{params}"), None),
        request(Method::GET, &format!("/predictions?{params}"), None),
    )
    .await?;
    let text = |v: &Value, key: &str| js::string_or(v.get(key), "");
    let number = |v: &Value, key: &str| v.get(key).and_then(Value::as_i64).unwrap_or(0);
    let poll = first(&polls).map(|p| {
        json!({
            "id": text(p, "id"),
            "title": text(p, "title"),
            "status": text(p, "status"),
            "startedAt": p.get("started_at"),
            "duration": number(p, "duration"),
            "choices": p.get("choices").and_then(Value::as_array).map(|choices| choices.iter().map(|c| json!({
                "id": text(c, "id"),
                "title": text(c, "title"),
                "votes": number(c, "votes"),
            })).collect::<Vec<_>>()).unwrap_or_default(),
        })
    });
    let prediction = first(&predictions).map(|p| {
        json!({
            "id": text(p, "id"),
            "title": text(p, "title"),
            "status": text(p, "status"),
            "startedAt": p.get("created_at"),
            "window": number(p, "prediction_window"),
            "winnerId": p.get("winning_outcome_id"),
            "outcomes": p.get("outcomes").and_then(Value::as_array).map(|outcomes| outcomes.iter().map(|o| json!({
                "id": text(o, "id"),
                "title": text(o, "title"),
                "users": number(o, "users"),
                "points": number(o, "channel_points"),
                "color": text(o, "color"),
            })).collect::<Vec<_>>()).unwrap_or_default(),
        })
    });
    Ok(json!({ "poll": poll, "prediction": prediction }))
}

/// The options of a poll or a prediction, checked: from `min` to `max`, of at most 25 characters.
fn options(
    list: &[String],
    min: usize,
    max: usize,
    what: fn(usize, usize) -> String,
) -> anyhow::Result<Vec<Value>> {
    let list: Vec<&str> = list
        .iter()
        .map(|o| o.trim())
        .filter(|o| !o.is_empty())
        .collect();
    if list.len() < min || list.len() > max {
        anyhow::bail!(what(min, max));
    }
    if list.iter().any(|o| o.chars().count() > 25) {
        anyhow::bail!(tr!("desktop.twitch.eachChoiceCanHave25CharactersAt"));
    }
    Ok(list.iter().map(|o| json!({ "title": o })).collect())
}

fn poll_title(title: &str, max: usize) -> anyhow::Result<&str> {
    let title = title.trim();
    if title.is_empty() {
        anyhow::bail!(tr!("desktop.twitch.enterTheQuestion"));
    }
    if title.chars().count() > max {
        anyhow::bail!(tr!(
            "desktop.twitch.theQuestionCanHaveCharactersAtMost",
            max = max
        ));
    }
    Ok(title)
}

/// Starts a poll of `duration` seconds (15 s to 30 min); `points`, the channel points of each extra vote.
pub async fn create_poll(
    title: &str,
    choices: &[String],
    duration: i64,
    points: Option<i64>,
) -> anyhow::Result<()> {
    let title = poll_title(title, 60)?;
    let choices = options(choices, 2, 5, |min, max| {
        tr!("desktop.poll.options", min = min, max = max)
    })?;
    if !(15..=1800).contains(&duration) {
        anyhow::bail!(tr!("desktop.twitch.thePollMustLastBetween15Seconds"));
    }
    let user = authenticated_user().await?;
    let mut body = json!({ "broadcaster_id": user.id, "title": title, "choices": choices, "duration": duration });
    if let Some(points) = points.filter(|p| *p > 0) {
        body["channel_points_voting_enabled"] = json!(true);
        body["channel_points_per_vote"] = json!(points.min(1_000_000));
    }
    request(Method::POST, "/polls", Some(body)).await?;
    Ok(())
}

/// Ends the poll: TERMINATED shows the result in the chat; ARCHIVED, doesn't.
pub async fn end_poll(id: &str, status: &str) -> anyhow::Result<()> {
    required(id, poll_required())?;
    if !matches!(status, "TERMINATED" | "ARCHIVED") {
        anyhow::bail!(tr!("desktop.twitch.thatPollActionDoesntExist"));
    }
    let user = authenticated_user().await?;
    request(
        Method::PATCH,
        "/polls",
        Some(json!({ "broadcaster_id": user.id, "id": id, "status": status })),
    )
    .await?;
    Ok(())
}

/// Starts a prediction open for `window` seconds (30 s to 30 min).
pub async fn create_prediction(
    title: &str,
    outcomes: &[String],
    window: i64,
) -> anyhow::Result<()> {
    let title = poll_title(title, 45)?;
    let outcomes = options(outcomes, 2, 10, |min, max| {
        tr!("desktop.prediction.options", min = min, max = max)
    })?;
    if !(30..=1800).contains(&window) {
        anyhow::bail!(tr!("desktop.twitch.bettingMustBeOpenBetween30Seconds"));
    }
    let user = authenticated_user().await?;
    request(
        Method::POST,
        "/predictions",
        Some(json!({ "broadcaster_id": user.id, "title": title, "outcomes": outcomes, "prediction_window": window })),
    )
    .await?;
    Ok(())
}

/// LOCKED closes the bets; RESOLVED gives the points to the `winner`; CANCELED gives them back.
pub async fn update_prediction(id: &str, status: &str, winner: Option<&str>) -> anyhow::Result<()> {
    required(id, poll_required())?;
    let user = authenticated_user().await?;
    let mut body = json!({ "broadcaster_id": user.id, "id": id, "status": status });
    match status {
        "LOCKED" | "CANCELED" => {}
        "RESOLVED" => match winner.filter(|w| !w.is_empty()) {
            Some(winner) => body["winning_outcome_id"] = json!(winner),
            None => anyhow::bail!(tr!("desktop.twitch.chooseTheWinningOutcome")),
        },
        _ => anyhow::bail!(tr!("desktop.twitch.thatPredictionActionDoesntExist")),
    }
    request(Method::PATCH, "/predictions", Some(body)).await?;
    Ok(())
}

/// The permission to send announcements, asked since 1.7.28 (checked first: a request without it would disconnect the
/// account).
const ANNOUNCEMENT_SCOPE: &str = "moderator:manage:announcements";
/// The colors of an announcement; primary is the one of the channel.
pub const ANNOUNCEMENT_COLORS: [&str; 5] = ["primary", "blue", "green", "orange", "purple"];

/// Sends an announcement to the chat of the channel, highlighted with a color.
pub async fn send_announcement(text: &str, color: &str) -> anyhow::Result<()> {
    let message = text.trim();
    if message.is_empty() {
        anyhow::bail!(tr!("app.desktop.twitch.theAnnouncementCantBeEmpty"));
    }
    if message.encode_utf16().count() > 500 {
        anyhow::bail!(tr!("app.desktop.twitch.theAnnouncementCantBeLongerThan500"));
    }
    if !ANNOUNCEMENT_COLORS.contains(&color) {
        anyhow::bail!(tr!("app.desktop.twitch.theAnnouncementColorIsNotValid"));
    }
    if !granted_scopes()
        .await?
        .iter()
        .any(|s| s == ANNOUNCEMENT_SCOPE)
    {
        anyhow::bail!(tr!(
            "app.desktop.twitch.reconnectTheTwitchAccountToSendAnnouncements"
        ));
    }
    let user = authenticated_user().await?;
    let endpoint = format!(
        "/chat/announcements?{}",
        query(&[("broadcaster_id", &user.id), ("moderator_id", &user.id)])
    );
    request(
        Method::POST,
        &endpoint,
        Some(json!({ "message": message, "color": color })),
    )
    .await?;
    Ok(())
}

pub async fn send_message(text: &str, reply_to: Option<&str>) -> anyhow::Result<String> {
    let message = text.trim();
    if message.is_empty() {
        anyhow::bail!(tr!("desktop.api.theMessageCantBeEmpty"));
    }
    if message.encode_utf16().count() > 500 {
        anyhow::bail!(tr!("app.desktop.kick.theMessageCantBeLongerThan500"));
    }
    let user = authenticated_user().await?;
    let mut body = json!({ "broadcaster_id": user.id, "sender_id": user.id, "message": message });
    if let Some(reply) = reply_to.filter(|r| !r.is_empty()) {
        body["reply_parent_message_id"] = json!(reply);
    }
    let response = request(Method::POST, "/chat/messages", Some(body)).await?;
    let sent = first(&response);
    let id = sent
        .filter(|s| s.get("is_sent").and_then(Value::as_bool) == Some(true))
        .and_then(|s| s.get("message_id"))
        .and_then(Value::as_str)
        .filter(|id| !id.is_empty());
    match id {
        Some(id) => Ok(id.to_string()),
        None => {
            let reason = sent
                .and_then(|s| s.pointer("/drop_reason/message"))
                .and_then(Value::as_str)
                .filter(|m| !m.is_empty())
                .map(|m| format!(" {m}"))
                .unwrap_or_default();
            anyhow::bail!(tr!(
                "app.desktop.twitch.twitchDidntSendTheMessage",
                reason = reason
            ))
        }
    }
}

pub fn invalidate_user() {
    forget_user();
}

/// After connecting the account: validates it and connects EventSub again.
pub async fn validate_connection() -> anyhow::Result<User> {
    forget_user();
    let user = authenticated_user().await?;
    {
        let mut state = STATE.lock().unwrap();
        close_socket(&mut state);
        clear_timers(&mut state);
        state.shutting_down = false;
    }
    connect_eventsub(user.clone());
    tracing::info!(
        "[TwitchModeration] Cuenta validada: {} ({})",
        user.display_name,
        user.id
    );
    Ok(user)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_cheer_is_the_bit_of_its_tier_and_its_number() {
        let cheer = |bits: u64| {
            cheer_fragments(&json!({
                "type": "cheermote", "text": format!("Cheer{bits}"),
                "cheermote": { "prefix": "cheer", "bits": bits, "tier": 1 }
            }))
            .unwrap()
        };
        let [image, number] = cheer(20);
        assert_eq!(image["type"], "emote");
        assert_eq!(image["imageUrl"], "/bits/1.gif");
        assert_eq!(number, json!({ "type": "text", "text": "20" }));
        for (bits, tier) in [
            (99, 1),
            (100, 100),
            (4_999, 1_000),
            (5_000, 5_000),
            (99_999, 10_000),
            (250_000, 100_000),
        ] {
            assert_eq!(cheer(bits)[0]["imageUrl"], format!("/bits/{tier}.gif"));
        }
        assert!(cheer_fragments(&json!({ "type": "text", "text": "hola" })).is_none());
    }

    #[test]
    fn the_modes_of_the_chat_are_read_from_its_settings() {
        let settings = json!({
            "slow_mode": true, "slow_mode_wait_time": 30,
            "follower_mode": true, "follower_mode_duration": 0,
            "subscriber_mode": false, "emote_mode": true, "unique_chat_mode": false,
        });
        assert_eq!(
            parse_chat_modes(Some(&settings)),
            json!({ "slow": 30, "followers": 0, "subscribers": false, "emotes": true, "unique": false })
        );
        let off = json!({ "slow_mode": false, "slow_mode_wait_time": 30, "follower_mode": false });
        assert_eq!(parse_chat_modes(Some(&off))["slow"], Value::Null);
        assert_eq!(parse_chat_modes(None)["followers"], Value::Null);
    }

    #[test]
    fn only_the_modes_given_change_within_the_limits() {
        assert_eq!(
            chat_modes_patch(&json!({ "slow": 30 })).unwrap(),
            json!({ "slow_mode": true, "slow_mode_wait_time": 30 })
        );
        assert_eq!(
            chat_modes_patch(&json!({ "followers": null, "emotes": true })).unwrap(),
            json!({ "follower_mode": false, "emote_mode": true })
        );
        for wrong in [
            json!({}),
            json!({ "slow": 2 }),
            json!({ "slow": 121 }),
            json!({ "followers": 129_601 }),
            json!({ "followers": 1.5 }),
            json!({ "unique": "yes" }),
        ] {
            assert!(chat_modes_patch(&wrong).is_err(), "{wrong}");
        }
    }

    #[test]
    fn moderation_actions() {
        let timeout = json!({
            "action": "timeout",
            "moderator_user_name": "ModUno",
            "timeout": {
                "user_id": "100",
                "user_name": "Usuario",
                "reason": "spam",
                "expires_at": "2026-01-01T00:10:00Z",
            },
        });
        let now = js::parse_date("2026-01-01T00:00:00Z").unwrap();
        let sanction = parse_moderate("e1", &timeout, now).unwrap();
        assert_eq!(
            (sanction.action, sanction.user_id.as_str(), sanction.seconds),
            ("timeout", "100", Some(600))
        );
        assert_eq!(sanction.detail.as_deref(), Some("spam"));

        let request = json!({
            "action": "deny_unban_request",
            "moderator_user_name": "ModUno",
            "unban_request": { "user_id": "7", "moderator_message": "no" },
        });
        assert_eq!(
            parse_moderate("e2", &request, now)
                .unwrap()
                .detail
                .as_deref(),
            Some("no")
        );

        assert_eq!(sanction.user_name.as_deref(), Some("Usuario"));

        // The modes of the whole chat, with their time
        let slow = json!({ "action": "slow", "moderator_user_name": "ModUno", "slow": { "wait_time_seconds": 30 } });
        let slow = parse_moderate("e3", &slow, now).unwrap();
        assert_eq!(
            (slow.action, slow.user_id.as_str(), slow.seconds),
            ("slow", "", Some(30))
        );
        let followers =
            json!({ "action": "followers", "followers": { "follow_duration_minutes": 10 } });
        assert_eq!(
            parse_moderate("e4", &followers, now).unwrap().seconds,
            Some(600)
        );
        assert_eq!(
            parse_moderate("e5", &json!({ "action": "emoteonlyoff" }), now)
                .unwrap()
                .action,
            "emoteonlyoff"
        );

        // What is done in the other channels of a shared chat
        let shared = json!({ "action": "shared_chat_ban", "shared_chat_ban": { "user_id": "9" } });
        assert!(parse_moderate("e6", &shared, now).is_none());
    }

    #[test]
    fn the_modes_changed_from_wavyn_are_named_as_twitch_does() {
        assert_eq!(
            mode_actions(
                &json!({ "slow_mode": true, "slow_mode_wait_time": 30, "emote_mode": false })
            ),
            vec![("slow", Some(30)), ("emoteonlyoff", None)]
        );
        assert_eq!(
            mode_actions(&json!({ "follower_mode": true, "follower_mode_duration": 10 })),
            vec![("followers", Some(600))]
        );
    }
}
