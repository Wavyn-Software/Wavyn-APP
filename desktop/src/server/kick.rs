//! The Kick account connected in Wavyn: its public API (moderation, chat, rewards) and its events (redemptions,
//! subscriptions, KICKs), which arrive by webhook to the backend and it publishes in Redis (wavyn-app:kick:<user_id>).

use crate::i18n::{tr, tr_count};
use std::collections::{HashMap, VecDeque};
use std::future::Future;
use std::pin::Pin;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{LazyLock, Mutex};
use std::time::Duration;

use futures_util::{SinkExt, StreamExt};
use reqwest::Method;
use serde_json::{Map, Value, json};
use tokio_tungstenite::tungstenite::Message;

use super::{
    BACKEND, KICK, UserError, alerts, chat, db, http, js, oauth, redemptions, status, timers,
    user_error, viewer,
};

const API: &str = "https://api.kick.com/public/v1";
/// The search of categories, in the version 2 of the API (the one of /public/v1 is deprecated).
const CATEGORIES_URL: &str = "https://api.kick.com/public/v2/categories";
/// Kick searches the categories from 3 letters.
const MIN_CATEGORY_SEARCH: usize = 3;
/// The permission of the ad breaks: optional, the accounts connected before Wavyn asked for it don't have it.
const ADS_SCOPE: &str = "ads:write";
const INTROSPECT_URL: &str = "https://id.kick.com/oauth/token/introspect";
fn reconnect_message() -> &'static str {
    tr!("app.desktop.kick.theKickSessionHasExpiredOrIs")
}
fn not_connected() -> &'static str {
    tr!("app.desktop.kick.kickIsNotConnectedSignInWith")
}

/// Every permission Wavyn needs (the same the backend asks for).
pub const REQUIRED_SCOPES: [&str; 9] = [
    "user:read",
    "channel:read",
    "moderation:ban",
    "moderation:chat_message:manage",
    "chat:write",
    "events:subscribe",
    "channel:rewards:read",
    "channel:rewards:write",
    "kicks:read",
];

/// The message for the user, without technical details (the missing scopes go to the log).
pub fn missing_scopes_message() -> &'static str {
    tr!("app.desktop.kick.youDidntGrantAllThePermissionsWavyn")
}

pub fn missing_scopes_log(missing: &[&str]) -> String {
    format!("Faltan los permisos de Kick: {}.", missing.join(", "))
}

/// The token is valid but lacks permissions: the account is disconnected and has to be connected again (403).
fn permission_error() -> anyhow::Error {
    user_error(403, missing_scopes_message())
}

pub fn is_permission_error(error: &anyhow::Error) -> bool {
    error
        .downcast_ref::<UserError>()
        .is_some_and(|e| e.status == 403)
}

/// If the token is active and the permissions Kick gave it.
pub async fn introspect_token(token: &str) -> anyhow::Result<(bool, Vec<String>)> {
    let response = http()
        .post(INTROSPECT_URL)
        .bearer_auth(token)
        .timeout(Duration::from_secs(15))
        .send()
        .await?;
    let ok = response.status().is_success();
    let data: Value = response.json().await.unwrap_or(Value::Null);
    let active = ok && data.pointer("/data/active").and_then(Value::as_bool) == Some(true);
    let scopes = data
        .pointer("/data/scope")
        .and_then(Value::as_str)
        .unwrap_or_default()
        .split(' ')
        .filter(|s| !s.is_empty())
        .map(String::from)
        .collect();
    Ok((active, scopes))
}

fn missing_of(scopes: &[String]) -> Vec<&'static str> {
    REQUIRED_SCOPES
        .into_iter()
        .filter(|scope| !scopes.iter().any(|s| s == scope))
        .collect()
}

/// The required permissions a token lacks (empty: it has them all).
pub async fn missing_scopes(token: &str) -> anyhow::Result<Vec<&'static str>> {
    let (active, scopes) = introspect_token(token).await?;
    if !active {
        anyhow::bail!(tr!("desktop.kick.kickDoesntRecognizeTheAccountToken"));
    }
    Ok(missing_of(&scopes))
}

// ── The API ──────────────────────────────────────────────────────────────────────────────────────────────────────────

#[derive(Clone)]
struct KickUser {
    user_id: Value,
}

struct Api {
    user: Option<KickUser>,
    /// The introspection of a token: asked to Kick only once.
    scopes: Option<(String, bool, Vec<String>)>,
}

static API_STATE: Mutex<Api> = Mutex::new(Api {
    user: None,
    scopes: None,
});

async fn introspect(token: &str) -> anyhow::Result<(bool, Vec<String>)> {
    if let Some((cached, active, scopes)) = API_STATE.lock().unwrap().scopes.clone()
        && cached == token
    {
        return Ok((active, scopes));
    }
    let (active, scopes) = introspect_token(token).await?;
    API_STATE.lock().unwrap().scopes = Some((token.to_string(), active, scopes.clone()));
    Ok((active, scopes))
}

async fn access_token() -> anyhow::Result<String> {
    match oauth::access_token(KICK).await {
        Ok(Some(token)) => Ok(token),
        Ok(None) => anyhow::bail!(not_connected()),
        Err(_) => anyhow::bail!(reconnect_message()),
    }
}

/// The permissions Kick gave the current token.
pub async fn granted_scopes() -> anyhow::Result<Vec<String>> {
    Ok(introspect(&access_token().await?).await?.1)
}

fn forget_user() {
    API_STATE.lock().unwrap().user = None;
}

pub fn invalidate_user() {
    let mut api = API_STATE.lock().unwrap();
    api.user = None;
    api.scopes = None;
}

/// A request to the public API of Kick with the connected account. `path` goes after /public/v1, or is a whole address.
pub async fn request(method: Method, path: &str, body: Option<Value>) -> anyhow::Result<Value> {
    let client = oauth::client_id(KICK).ok_or_else(|| anyhow::anyhow!(not_connected()))?;
    let url = if path.starts_with("https://") {
        path.to_string()
    } else {
        format!("{API}{path}")
    };
    let send = |token: String| {
        let mut request = http()
            .request(method.clone(), url.clone())
            .bearer_auth(token)
            .header("Client-Id", client.clone())
            .timeout(Duration::from_secs(30));
        if let Some(body) = &body {
            request = request.json(body);
        }
        request.send()
    };
    let token = access_token().await?;
    let mut response = send(token.clone()).await?;
    // Kick answers 401 both with an expired token and when a permission is missing. With the token active it is a
    // missing permission; else it is renewed and tried once more
    if response.status().as_u16() == 401 {
        let (active, scopes) = introspect(&token).await.unwrap_or((false, Vec::new()));
        if active {
            let missing = missing_of(&scopes);
            forget_user();
            let reason = if missing.is_empty() {
                format!("Kick ha denegado {path} por falta de permisos.")
            } else {
                missing_scopes_log(&missing)
            };
            oauth::disconnect(KICK, &reason, Some(missing_scopes_message())).await;
            return Err(permission_error());
        }
        let refreshed = oauth::refresh(KICK, Some(&token))
            .await
            .map_err(|_| anyhow::anyhow!(reconnect_message()))?;
        response = send(refreshed).await?;
        if response.status().as_u16() == 401 {
            forget_user();
            // It won't fix itself: Kick is disconnected to connect it again
            oauth::disconnect(KICK, reconnect_message(), None).await;
            anyhow::bail!(reconnect_message());
        }
    }
    let code = response.status().as_u16();
    if !response.status().is_success() {
        let details = response.text().await.unwrap_or_default();
        // Kick only lets edit or delete the rewards created by the same app: not a missing permission
        if code == 403
            && path.starts_with("/channels/rewards/")
            && !path.starts_with("/channels/rewards/redemptions")
        {
            anyhow::bail!(tr!("desktop.kick.kickOnlyLetsYouEditOrDelete"));
        }
        // Without the permission of the events or the rewards. Other 403 (banning a moderator) aren't of permissions
        if code == 403
            && (details.to_lowercase().contains("scope")
                || path.starts_with("/events")
                || path.starts_with("/channels/rewards"))
        {
            forget_user();
            oauth::disconnect(
                KICK,
                &tr!(
                    "app.desktop.kick.kickDenied403",
                    path = path,
                    details = details
                ),
                Some(missing_scopes_message()),
            )
            .await;
            return Err(permission_error());
        }
        anyhow::bail!(tr!(
            "app.desktop.kick.kickError",
            code = code,
            details = details
        ));
    }
    if code == 204 {
        return Ok(Value::Null);
    }
    let text = response.text().await?;
    Ok(serde_json::from_str(&text).unwrap_or(Value::Null))
}

/// The id of the account connected (its channel).
pub async fn own_id() -> anyhow::Result<String> {
    Ok(js::string_or(Some(&user().await?.user_id), ""))
}

async fn user() -> anyhow::Result<KickUser> {
    if let Some(user) = API_STATE.lock().unwrap().user.clone() {
        return Ok(user);
    }
    let result = request(Method::GET, "/users", None).await?;
    let user = result
        .pointer("/data/0")
        .filter(|u| !u.is_null())
        .ok_or_else(|| {
            anyhow::anyhow!(tr!("app.desktop.kick.couldntGetTheConnectedKickAccount"))
        })?;
    let user = KickUser {
        user_id: user.get("user_id").cloned().unwrap_or(Value::Null),
    };
    API_STATE.lock().unwrap().user = Some(user.clone());
    Ok(user)
}

fn encode(text: &str) -> String {
    percent_encoding::utf8_percent_encode(text, percent_encoding::NON_ALPHANUMERIC).to_string()
}

pub async fn delete_message(id: &str) -> anyhow::Result<()> {
    request(Method::DELETE, &format!("/chat/{}", encode(id)), None).await?;
    Ok(())
}

/// Bans a user; with `duration` (minutes), for a time.
pub async fn suspend_user(
    user_id: &str,
    duration: Option<f64>,
    reason: Option<&str>,
) -> anyhow::Result<()> {
    let moderator = user().await?;
    let mut body = json!({
        "broadcaster_user_id": moderator.user_id,
        "user_id": js::number_from_str(user_id).map(js::json_number).unwrap_or(Value::Null),
    });
    if let Some(duration) = duration.filter(|d| *d != 0.0 && !d.is_nan()) {
        body["duration"] = js::json_number(duration);
    }
    if let Some(reason) = reason.map(str::trim).filter(|r| !r.is_empty()) {
        body["reason"] = json!(reason);
    }
    request(Method::POST, "/moderation/bans", Some(body)).await?;
    Ok(())
}

/// Removes the ban or the timeout of a user.
pub async fn unsuspend_user(user_id: &str) -> anyhow::Result<()> {
    let moderator = user().await?;
    let body = json!({
        "broadcaster_user_id": moderator.user_id,
        "user_id": js::number_from_str(user_id).map(js::json_number).unwrap_or(Value::Null),
    });
    request(Method::DELETE, "/moderation/bans", Some(body)).await?;
    Ok(())
}

/// Sends a message to the chat of the channel (as a reply). Requires chat:write.
pub async fn send_message(text: &str, reply_to: Option<&str>) -> anyhow::Result<()> {
    let content = text.trim();
    if content.is_empty() {
        anyhow::bail!(tr!("desktop.api.theMessageCantBeEmpty"));
    }
    if content.encode_utf16().count() > 500 {
        anyhow::bail!(tr!("app.desktop.kick.theMessageCantBeLongerThan500"));
    }
    let user = user().await?;
    let mut body =
        json!({ "content": content, "type": "user", "broadcaster_user_id": user.user_id });
    if let Some(reply) = reply_to.filter(|r| !r.is_empty()) {
        body["reply_to_message_id"] = json!(reply);
    }
    let result = request(Method::POST, "/chat", Some(body)).await?;
    if result.pointer("/data/is_sent") == Some(&Value::Bool(false)) {
        anyhow::bail!(tr!("desktop.kick.kickDidntSendTheMessage"));
    }
    if let Some(id) = result.pointer("/data/message_id").and_then(Value::as_str) {
        chat::expect_own_kick_message(js::string(&user.user_id), id.into(), content.into());
    }
    Ok(())
}

// ── The information of the stream ────────────────────────────────────────────────────────────────────────────────────

/// The permission to change the title and the category: optional, asked since 1.7.28 (checked first: a request without
/// it would disconnect the account).
const CHANNEL_WRITE: &str = "channel:write";
/// Where the streamer changes them in Kick.
pub const DASHBOARD_URL: &str = "https://dashboard.kick.com/stream";

/// The title and the category of the channel, or `needsReconnect` without the permission.
pub async fn stream_info() -> anyhow::Result<Value> {
    if !granted_scopes().await?.iter().any(|s| s == CHANNEL_WRITE) {
        return Ok(json!({ "needsReconnect": true }));
    }
    let channels = request(Method::GET, "/channels", None).await?;
    let channel = channels.pointer("/data/0");
    let title = channel
        .and_then(|c| c.get("stream_title"))
        .and_then(Value::as_str)
        .filter(|t| !t.is_empty());
    let category = channel
        .and_then(|c| c.get("category"))
        .filter(|c| c.get("id").is_some_and(|id| !id.is_null() && id != 0))
        .map(|c| json!({ "id": js::string_or(c.get("id"), ""), "name": c.get("name") }));
    // Kick doesn't always say which tags the channel has
    let tags = channel
        .and_then(|c| c.get("custom_tags").or_else(|| c.get("tags")))
        .filter(|t| t.is_array())
        .cloned();
    Ok(json!({ "title": title, "category": category, "tags": tags }))
}

/// When the stream of the connected channel started (ms), or None if it isn't live.
pub async fn stream_started_at() -> anyhow::Result<Option<i64>> {
    let channels = request(Method::GET, "/channels", None).await?;
    let stream = channels.pointer("/data/0/stream");
    let live = stream
        .and_then(|s| s.get("is_live"))
        .and_then(Value::as_bool)
        .unwrap_or(false);
    Ok(stream
        .filter(|_| live)
        .and_then(|s| s.get("start_time"))
        .and_then(Value::as_str)
        .and_then(js::parse_date))
}

/// How many are watching the stream of the connected channel, or None if it isn't live.
pub async fn viewers() -> anyhow::Result<super::viewers::Live> {
    let channels = request(Method::GET, "/channels", None).await?;
    Ok(channels
        .pointer("/data/0/stream")
        .filter(|s| s.get("is_live").and_then(Value::as_bool) == Some(true))
        .map(|s| super::viewers::Viewers(s.get("viewer_count").and_then(Value::as_i64))))
}

/// Changes the title, the category (the id of a category of search_categories) and/or the tags.
pub async fn update_stream_info(
    title: Option<&str>,
    category: Option<&str>,
    tags: Option<&[String]>,
) -> anyhow::Result<()> {
    if !granted_scopes().await?.iter().any(|s| s == CHANNEL_WRITE) {
        anyhow::bail!(tr!("app.desktop.kick.toChangeTheTitleOrTheCategory"));
    }
    let mut body = Map::new();
    if let Some(title) = title {
        body.insert("stream_title".into(), json!(title));
    }
    if let Some(category) = category {
        let id: i64 = category
            .parse()
            .map_err(|_| anyhow::anyhow!(tr!("app.desktop.kick.theKickCategoryIsNotValid")))?;
        body.insert("category_id".into(), json!(id));
    }
    if let Some(tags) = tags {
        body.insert("custom_tags".into(), json!(tags));
    }
    request(Method::PATCH, "/channels", Some(Value::Object(body))).await?;
    Ok(())
}

/// The categories of Kick whose name has that text: id, name and image.
pub async fn search_categories(text: &str) -> anyhow::Result<Vec<Value>> {
    let text = text.trim();
    if text.chars().count() < MIN_CATEGORY_SEARCH {
        return Ok(Vec::new());
    }
    let response = request(
        Method::GET,
        &format!("{CATEGORIES_URL}?name={}&limit=20", encode(text)),
        None,
    )
    .await?;
    Ok(response
        .get("data")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .take(20)
        .map(|c| {
            json!({
                "id": js::string_or(c.get("id"), ""),
                "name": c.get("name"),
                "image": c.get("thumbnail"),
            })
        })
        .collect())
}

/// The rewards of the channel for the variants of the points alert. Requires channel:rewards:read.
pub async fn list_rewards() -> anyhow::Result<Vec<Value>> {
    let result = request(Method::GET, "/channels/rewards", None).await?;
    Ok(result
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

/// Where the streamer manages the rewards in Kick.
pub const REWARDS_URL: &str = "https://dashboard.kick.com";

/// The rewards of the channel with all their fields (shared/models/KickReward.ts), or `needsReconnect`.
pub async fn rewards() -> anyhow::Result<Value> {
    let scopes = granted_scopes().await?;
    if !scopes
        .iter()
        .any(|s| s == "channel:rewards:write" || s == "channel:rewards:read")
    {
        return Ok(json!({ "needsReconnect": true, "link": REWARDS_URL }));
    }
    let result = request(Method::GET, "/channels/rewards", None).await?;
    let rewards: Vec<Value> = result
        .get("data")
        .and_then(Value::as_array)
        .map(|list| list.iter().map(reward_json).collect())
        .unwrap_or_default();
    Ok(json!({ "rewards": rewards, "link": REWARDS_URL }))
}

fn reward_json(reward: &Value) -> Value {
    let flag = |key: &str| reward.get(key).and_then(Value::as_bool).unwrap_or(false);
    json!({
        "id": js::string_or(reward.get("id"), ""),
        "title": js::string_or(reward.get("title"), ""),
        "description": js::string_or(reward.get("description"), ""),
        "cost": reward.get("cost").and_then(Value::as_i64).unwrap_or(0),
        "color": js::string_or(reward.get("background_color"), ""),
        "enabled": flag("is_enabled"),
        "paused": flag("is_paused"),
        "userInput": flag("is_user_input_required"),
        "skipQueue": flag("should_redemptions_skip_request_queue"),
    })
}

/// The fields of Kick from those of Wavyn (title, cost, description, color, enabled, paused, userInput, skipQueue),
/// checked. Creating, the title and the cost are required and it can't be paused.
pub fn reward_fields(body: &Value, create: bool) -> Result<Value, String> {
    let mut fields = serde_json::Map::new();
    if let Some(title) = body.get("title").and_then(Value::as_str).map(str::trim) {
        if title.is_empty() || title.chars().count() > 50 {
            return Err(tr!("desktop.kick.theNameMustHaveBetween1And").into());
        }
        fields.insert("title".into(), json!(title));
    } else if create {
        return Err(tr!("desktop.kick.enterTheNameOfTheReward").into());
    }
    match body.get("cost") {
        Some(cost) => match cost.as_i64().filter(|c| *c >= 1) {
            Some(cost) => {
                fields.insert("cost".into(), json!(cost));
            }
            None => return Err(tr!("desktop.kick.theCostMustBeAtLeast1").into()),
        },
        None if create => return Err(tr!("desktop.kick.enterHowManyPointsItCosts").into()),
        None => {}
    }
    if let Some(description) = body.get("description").and_then(Value::as_str) {
        if description.chars().count() > 200 {
            return Err(tr!("desktop.kick.theDescriptionCantBeLongerThan200").into());
        }
        fields.insert("description".into(), json!(description.trim()));
    }
    if let Some(color) = body.get("color").and_then(Value::as_str) {
        let valid = color.len() == 7
            && color.starts_with('#')
            && color[1..].chars().all(|c| c.is_ascii_hexdigit());
        if !valid {
            return Err(tr!("desktop.kick.theColorMustLookLike00e701").into());
        }
        fields.insert("background_color".into(), json!(color));
    }
    let mut flag = |key: &str, kick: &str| {
        if let Some(value) = body.get(key).and_then(Value::as_bool) {
            fields.insert(kick.into(), json!(value));
        }
    };
    flag("enabled", "is_enabled");
    flag("userInput", "is_user_input_required");
    flag("skipQueue", "should_redemptions_skip_request_queue");
    if !create {
        flag("paused", "is_paused");
    }
    if fields.is_empty() {
        return Err(tr!("desktop.api.thereIsNothingToChange").into());
    }
    Ok(Value::Object(fields))
}

/// Creates a reward (at most 50 per channel).
pub async fn create_reward(fields: Value) -> anyhow::Result<()> {
    request(Method::POST, "/channels/rewards", Some(fields)).await?;
    Ok(())
}

fn reward_path(id: &str) -> anyhow::Result<String> {
    if id.is_empty() || !id.chars().all(|c| c.is_ascii_alphanumeric()) {
        anyhow::bail!(tr!("desktop.kick.theRewardIsNotValid"));
    }
    Ok(format!("/channels/rewards/{id}"))
}

/// Changes a reward. Kick only lets change the ones created by Wavyn.
pub async fn update_reward(id: &str, fields: Value) -> anyhow::Result<()> {
    request(Method::PATCH, &reward_path(id)?, Some(fields)).await?;
    Ok(())
}

pub async fn delete_reward(id: &str) -> anyhow::Result<()> {
    request(Method::DELETE, &reward_path(id)?, None).await?;
    Ok(())
}

// ── The events ───────────────────────────────────────────────────────────────────────────────────────────────────────

const EVENTS: [&str; 6] = [
    "channel.reward.redemption.updated",
    "channel.subscription.new",
    "channel.subscription.renewal",
    "channel.subscription.gifts",
    "kicks.gifted",
    "moderation.banned",
];
const RETRY_DELAYS_MS: [u64; 4] = [5000, 10_000, 30_000, 60_000];
const HEARTBEAT_INTERVAL: Duration = Duration::from_secs(30);
const CHECK_INTERVAL: Duration = Duration::from_secs(5 * 60);
const CHECK_RETRY: Duration = Duration::from_secs(60);
const MAX_SEEN: usize = 500;

struct Events {
    socket: Option<u64>,
    task: Option<tokio::task::JoinHandle<()>>,
    reconnect: Option<tokio::task::JoinHandle<()>>,
    check: Option<tokio::task::JoinHandle<()>>,
    retry: Option<tokio::task::JoinHandle<()>>,
    stopped: bool,
    user_id: Option<Value>,
    seen: VecDeque<String>,
    /// The rewards Wavyn can manage (can_manage of Kick).
    manageable: HashMap<String, bool>,
    health: Map<String, Value>,
    redis_connected: bool,
    redis_attempts: usize,
    attempts: usize,
    /// The last problem of the periodic check (backend or subscriptions): its text and error.
    problem: Option<(String, String)>,
}

static EVENTS_STATE: LazyLock<Mutex<Events>> = LazyLock::new(|| {
    Mutex::new(Events {
        socket: None,
        task: None,
        reconnect: None,
        check: None,
        retry: None,
        stopped: true,
        user_id: None,
        seen: VecDeque::new(),
        manageable: HashMap::new(),
        health: disabled_health(),
        redis_connected: false,
        redis_attempts: 0,
        attempts: 0,
        problem: None,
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
    oauth::access_token_stored(KICK).is_some()
}

fn set_health(fields: Value) {
    {
        let mut state = EVENTS_STATE.lock().unwrap();
        if let Value::Object(fields) = fields {
            state.health.extend(fields);
        }
    }
    status::notify_changed();
}

fn disabled() {
    set_health(
        json!({ "state": "disabled", "text": tr!("app.desktop.kick.noAccountConnected"), "error": null, "retryAt": null }),
    );
}

pub fn events_health() -> Value {
    if !connected() {
        return Value::Object(disabled_health());
    }
    Value::Object(EVENTS_STATE.lock().unwrap().health.clone())
}

/// The state from the connection to Redis and the last check.
fn refresh_health() {
    let (stopped, redis, attempts, problem) = {
        let state = EVENTS_STATE.lock().unwrap();
        (
            state.stopped,
            state.redis_connected,
            state.redis_attempts,
            state.problem.clone(),
        )
    };
    if stopped {
        return;
    }
    if !redis {
        set_health(json!({
            "state": "connecting",
            "text": if attempts > 0 { tr!("app.desktop.kick.reconnecting") } else { tr!("app.desktop.kick.connecting") },
            "retryAt": null,
        }));
    } else if let Some((text, error)) = problem {
        set_health(json!({ "state": "error", "text": text, "error": error, "retryAt": null }));
    } else {
        set_health(
            json!({ "state": "online", "text": tr!("app.desktop.kick.receivingEvents"), "error": null, "retryAt": null }),
        );
    }
}

fn abort(task: &mut Option<tokio::task::JoinHandle<()>>) {
    if let Some(task) = task.take() {
        task.abort();
    }
}

fn clear_timers(state: &mut Events) {
    abort(&mut state.reconnect);
    abort(&mut state.check);
    abort(&mut state.retry);
}

fn initialize_boxed() -> Pin<Box<dyn Future<Output = ()> + Send>> {
    Box::pin(initialize())
}

pub async fn initialize() {
    let attempts = {
        let mut state = EVENTS_STATE.lock().unwrap();
        state.stopped = false;
        clear_timers(&mut state);
        state.attempts
    };
    if !connected() {
        disabled();
        return;
    }
    set_health(json!({
        "state": "connecting",
        "text": if attempts > 0 { tr!("app.desktop.kick.reconnecting") } else { tr!("app.desktop.kick.connecting") },
        "retryAt": null,
    }));
    let prepared = async {
        let user = user().await?;
        {
            let mut state = EVENTS_STATE.lock().unwrap();
            state.user_id = Some(user.user_id.clone());
            state.attempts = 0;
        }
        // Connected without every permission: disconnected, with a toast to connect it again with all of them
        let granted = granted_scopes().await?;
        let missing = missing_of(&granted);
        if !missing.is_empty() {
            tracing::warn!("[KickEvents] {}", missing_scopes_log(&missing));
            set_health(json!({
                "state": "error",
                "text": tr!("app.desktop.kick.kickPermissionsMissing"),
                "error": missing_scopes_message(),
                "retryAt": null,
            }));
            oauth::disconnect(
                KICK,
                &missing_scopes_log(&missing),
                Some(missing_scopes_message()),
            )
            .await;
            return anyhow::Ok(());
        }
        redemptions::register_resolver(KICK);
        connect();
        check().await;
        tracing::info!("[KickEvents] Eventos de Kick preparados.");
        Ok(())
    }
    .await;
    let Err(error) = prepared else {
        return;
    };
    tracing::error!("[KickEvents] No se pudieron preparar los eventos de Kick: {error:#}");
    // Missing permissions: retrying doesn't fix it
    if is_permission_error(&error) {
        set_health(
            json!({ "state": "error", "text": tr!("app.desktop.kick.kickPermissionsMissing"), "error": error.to_string(), "retryAt": null }),
        );
        return;
    }
    // Without a token it isn't retried: the account was disconnected
    if !connected() {
        disabled();
        return;
    }
    // The API of Kick down or blocked, without connection...: tried again
    let delay = {
        let mut state = EVENTS_STATE.lock().unwrap();
        let delay = RETRY_DELAYS_MS[state.attempts.min(RETRY_DELAYS_MS.len() - 1)];
        state.attempts += 1;
        state.retry = Some(tokio::spawn(async move {
            tokio::time::sleep(Duration::from_millis(delay)).await;
            EVENTS_STATE.lock().unwrap().retry = None;
            initialize_boxed().await;
        }));
        delay
    };
    set_health(json!({
        "state": "error",
        "text": tr!("app.desktop.kick.cantConnectToKick"),
        "error": tr!("app.desktop.kick.cantConnectToKickItWillBe"),
        "retryAt": db::now_ms() + delay as i64,
    }));
}

pub async fn shutdown() {
    let mut state = EVENTS_STATE.lock().unwrap();
    state.stopped = true;
    clear_timers(&mut state);
    state.socket = None;
    abort(&mut state.task);
    state.redis_connected = false;
}

/// Refreshing the status (dashboard), without cutting a connection that works.
pub async fn check_status() {
    if !connected() {
        disabled();
        return;
    }
    let (retrying, stopped, without_user, idle) = {
        let state = EVENTS_STATE.lock().unwrap();
        (
            state.retry.is_some(),
            state.stopped,
            state.user_id.is_none(),
            state.socket.is_none() && state.reconnect.is_none(),
        )
    };
    if retrying {
        return;
    }
    if stopped || without_user {
        initialize().await;
        return;
    }
    if idle {
        connect();
    }
    check().await;
}

/// The account connected or disconnected from Wavyn, or the reconnect button of the dashboard.
pub async fn restart() {
    shutdown().await;
    invalidate_user();
    {
        let mut state = EVENTS_STATE.lock().unwrap();
        state.manageable.clear();
        state.attempts = 0;
        state.redis_attempts = 0;
        state.problem = None;
    }
    initialize().await;
}

fn check_boxed() -> Pin<Box<dyn Future<Output = ()> + Send>> {
    Box::pin(check())
}

/// The periodic check: the backend answers and the account is still subscribed to every event (the missing ones are
/// created again). Every 5 minutes, or every minute while there is a problem.
async fn check() {
    {
        let mut state = EVENTS_STATE.lock().unwrap();
        abort(&mut state.check);
        if state.stopped {
            return;
        }
    }
    let unavailable = |error: &str| {
        Some((
            tr!("app.desktop.kick.kickEventsNotAvailable").to_string(),
            error.to_string(),
        ))
    };
    let backend = http()
        .get(format!("{BACKEND}/health"))
        .header("Cache-Control", "no-store")
        .timeout(Duration::from_secs(10))
        .send()
        .await;
    let problem = match backend {
        Ok(response) if response.status().is_success() => match subscribe_events().await {
            Ok(missing) if missing.is_empty() => None,
            Ok(missing) => {
                tracing::warn!("[KickEvents] Kick no ha aceptado: {}.", missing.join(", "));
                unavailable(tr!("app.desktop.kick.kickDidntAcceptTheSubscriptionToSome"))
            }
            Err(error) => {
                let message = error.to_string();
                tracing::warn!("[KickEvents] Error en la comprobación de Kick: {message}");
                if is_permission_error(&error) {
                    Some((
                        tr!("app.desktop.kick.kickPermissionsMissing").into(),
                        message,
                    ))
                } else if message.to_lowercase().contains("webhook not enabled") {
                    // The app of Kick doesn't have the webhooks on: it isn't of the account of the user
                    unavailable(tr!("app.desktop.kick.kickIsntSendingTheEventsOfYour"))
                } else {
                    Some((
                        tr!("app.desktop.kick.cantConnectToKick").into(),
                        tr!("app.desktop.kick.cantConnectToKickItWillBe").into(),
                    ))
                }
            }
        },
        other => {
            let code = other
                .ok()
                .map(|r| format!(" (HTTP {})", r.status().as_u16()))
                .unwrap_or_default();
            tracing::warn!("[KickEvents] El backend no responde{code}.");
            unavailable(tr!("app.desktop.kick.theServiceThatReceivesTheKickEvents"))
        }
    };
    let delay = if problem.is_some() {
        CHECK_RETRY
    } else {
        CHECK_INTERVAL
    };
    {
        let mut state = EVENTS_STATE.lock().unwrap();
        if state.stopped {
            return;
        }
        state.problem = problem;
    }
    refresh_health();
    let task = tokio::spawn(async move {
        tokio::time::sleep(delay).await;
        check_boxed().await;
    });
    let mut state = EVENTS_STATE.lock().unwrap();
    if let Some(previous) = state.check.replace(task) {
        previous.abort();
    }
}

/// Subscribes the account to the events it hasn't. Answers the ones still not subscribed.
async fn subscribe_events() -> anyhow::Result<Vec<String>> {
    let current = request(Method::GET, "/events/subscriptions", None).await?;
    let existing: Vec<String> = current
        .get("data")
        .and_then(Value::as_array)
        .map(|subscriptions| {
            subscriptions
                .iter()
                .filter_map(|s| {
                    s.get("event")
                        .filter(|e| !e.is_null())
                        .or_else(|| s.get("name"))
                        .and_then(Value::as_str)
                        .map(String::from)
                })
                .collect()
        })
        .unwrap_or_default();
    let missing: Vec<&str> = EVENTS
        .into_iter()
        .filter(|e| !existing.iter().any(|x| x == e))
        .collect();
    if missing.is_empty() {
        return Ok(Vec::new());
    }
    tracing::info!("[KickEvents] Suscribiendo a: {}", missing.join(", "));
    let events: Vec<Value> = missing
        .iter()
        .map(|name| json!({ "name": name, "version": 1 }))
        .collect();
    let result = request(
        Method::POST,
        "/events/subscriptions",
        Some(json!({ "method": "webhook", "events": events })),
    )
    .await?;
    let mut failed = Vec::new();
    for item in result
        .get("data")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        if let Some(error) = item
            .get("error")
            .filter(|e| !e.is_null() && e.as_str() != Some(""))
        {
            let name = js::string_or(item.get("name"), "undefined");
            let error = js::string(error);
            tracing::warn!("[KickEvents] No se pudo suscribir a {name}: {error}");
            failed.push(format!("{name} ({error})"));
        }
    }
    Ok(failed)
}

/// The channel of Redis where the backend publishes the webhooks of this account. A ping every 30 s to detect cuts.
fn connect() {
    let mut state = EVENTS_STATE.lock().unwrap();
    if state.stopped || state.socket.is_some() {
        return;
    }
    let Some(user_id) = state.user_id.clone() else {
        return;
    };
    let socket = SOCKETS.fetch_add(1, Ordering::SeqCst) + 1;
    state.socket = Some(socket);
    let channel = format!("wavyn-app:kick:{}", js::string(&user_id));
    state.task = Some(tokio::spawn(run(socket, channel)));
}

fn is_current(socket: u64) -> bool {
    EVENTS_STATE.lock().unwrap().socket == Some(socket)
}

async fn run(socket: u64, channel: String) {
    session(socket, &channel).await;
    let delay = {
        let mut state = EVENTS_STATE.lock().unwrap();
        if state.socket != Some(socket) {
            return;
        }
        state.socket = None;
        state.task = None;
        state.redis_connected = false;
        if state.stopped {
            return;
        }
        let delay = RETRY_DELAYS_MS[state.redis_attempts.min(RETRY_DELAYS_MS.len() - 1)];
        state.redis_attempts += 1;
        state.reconnect = Some(tokio::spawn(async move {
            tokio::time::sleep(Duration::from_millis(delay)).await;
            EVENTS_STATE.lock().unwrap().reconnect = None;
            connect();
        }));
        delay
    };
    set_health(json!({
        "state": "connecting",
        "text": tr!("app.desktop.kick.reconnecting"),
        "error": tr!("app.desktop.kick.theConnectionToTheEventServiceWas"),
        "retryAt": db::now_ms() + delay as i64,
    }));
}

async fn session(socket: u64, channel: &str) {
    let url = format!(
        "wss://redis.xtomanuel.dev/?mode=sub&channel={}",
        encode(channel)
    );
    let stream = match tokio_tungstenite::connect_async(url).await {
        Ok((stream, _)) => stream,
        Err(e) => {
            tracing::warn!("[KickEvents] Conexión con Redis perdida ({e}): se reconecta.");
            return;
        }
    };
    {
        let mut state = EVENTS_STATE.lock().unwrap();
        if state.socket != Some(socket) {
            return;
        }
        state.redis_connected = true;
        state.redis_attempts = 0;
    }
    refresh_health();
    let (mut sink, mut source) = stream.split();
    let mut heartbeat = tokio::time::interval_at(
        tokio::time::Instant::now() + HEARTBEAT_INTERVAL,
        HEARTBEAT_INTERVAL,
    );
    let mut awaiting_pong = false;
    loop {
        tokio::select! {
            message = source.next() => match message {
                Some(Ok(Message::Text(text))) => {
                    if !is_current(socket) {
                        return;
                    }
                    let text = text.to_string();
                    tokio::spawn(async move { handle_message(&text).await });
                }
                Some(Ok(Message::Pong(_))) => awaiting_pong = false,
                Some(Ok(Message::Close(_))) | None => return,
                Some(Ok(_)) => {}
                Some(Err(e)) => {
                    tracing::warn!("[KickEvents] Conexión con Redis perdida ({e}): se reconecta.");
                    return;
                }
            },
            _ = heartbeat.tick() => {
                if awaiting_pong {
                    tracing::warn!("[KickEvents] Redis no responde al ping: se reconecta.");
                    return;
                }
                awaiting_pong = true;
                if sink.send(Message::Ping(Default::default())).await.is_err() {
                    return;
                }
            }
        }
    }
}

fn display_name(user: Option<&Value>) -> String {
    let anonymous = user
        .and_then(|u| u.get("is_anonymous"))
        .is_some_and(|a| a.as_bool() == Some(true));
    match user.and_then(|u| u.get("username")).and_then(Value::as_str) {
        Some(name) if !anonymous && !name.is_empty() => name.to_string(),
        _ => tr!("app.desktop.notice.anonymous").into(),
    }
}

fn date_or_now(value: Option<&Value>) -> i64 {
    value
        .and_then(Value::as_str)
        .filter(|at| !at.is_empty())
        .and_then(js::parse_date)
        .unwrap_or_else(db::now_ms)
}

async fn handle_message(raw: &str) {
    if raw.trim().is_empty() {
        return;
    }
    let Ok(payload) = serde_json::from_str::<Value>(raw) else {
        tracing::error!("[KickEvents] Error procesando un evento: JSON no válido");
        return;
    };
    let packet = match payload.get("message") {
        Some(Value::String(text)) => match serde_json::from_str::<Value>(text) {
            Ok(packet) => packet,
            Err(e) => {
                tracing::error!("[KickEvents] Error procesando un evento: {e}");
                return;
            }
        },
        Some(packet) => packet.clone(),
        None => return,
    };
    let kind = packet
        .get("type")
        .and_then(Value::as_str)
        .filter(|t| !t.is_empty());
    let data = packet
        .get("data")
        .filter(|d| !d.is_null() && d != &&json!(false));
    let (Some(kind), Some(data)) = (kind, data) else {
        return;
    };
    {
        let mut state = EVENTS_STATE.lock().unwrap();
        state
            .health
            .insert("lastMessageAt".into(), json!(db::now_ms()));
        // The retries of the webhook
        if let Some(id) = packet
            .get("id")
            .and_then(Value::as_str)
            .filter(|id| !id.is_empty())
        {
            if state.seen.iter().any(|seen| seen == id) {
                return;
            }
            state.seen.push_back(id.to_string());
            if state.seen.len() > MAX_SEEN {
                state.seen.pop_front();
            }
        }
    }
    let months = || {
        js::number_or(data.get("duration"), 1.0)
            .as_f64()
            .unwrap_or(f64::NAN)
    };
    match kind {
        "moderation.banned" => {
            let id = packet.get("id").and_then(Value::as_str).unwrap_or_default();
            if let Some(sanction) = parse_banned(id, data, db::now_ms()) {
                viewer::record_kick_ban(sanction);
            }
        }
        "channel.reward.redemption.updated" => redemption(data).await,
        "channel.subscription.new" => {
            let months = months();
            let subscriber = data.get("subscriber");
            notice(
                &packet,
                subscriber,
                json!({
                    "kind": "subscription",
                    "text": if months > 1.0 {
                        tr_count!("app.desktop.notice.kickSubMonths", months, name = display_name(subscriber))
                    } else {
                        tr!("app.desktop.notice.kickSub", name = display_name(subscriber))
                    },
                }),
                "",
            );
        }
        "channel.subscription.renewal" => {
            let months = months();
            let subscriber = data.get("subscriber");
            let text = {
                let text = tr!(
                    "app.desktop.notice.kickRenewal",
                    name = display_name(subscriber)
                );
                if months > 1.0 {
                    format!("{text} {}", tr_count!("app.desktop.notice.total", months))
                } else {
                    text
                }
            };
            notice(
                &packet,
                subscriber,
                json!({
                    "kind": "resubscription",
                    "text": text,
                    "amount": js::json_number(months),
                }),
                "",
            );
        }
        "channel.subscription.gifts" => {
            let empty = Vec::new();
            let giftees = data
                .get("giftees")
                .and_then(Value::as_array)
                .unwrap_or(&empty);
            let count = giftees.len().max(1) as f64;
            let gifter = data.get("gifter");
            let text = if giftees.len() == 1 {
                tr!(
                    "app.desktop.notice.kickGift",
                    name = display_name(gifter),
                    count = 1,
                    recipient = js::string_or(giftees[0].get("username"), "undefined")
                )
            } else {
                tr_count!(
                    "app.desktop.notice.kickGifts",
                    count,
                    name = display_name(gifter)
                )
            };
            notice(
                &packet,
                gifter,
                json!({
                    "kind": if count > 1.0 { "community-gift" } else { "gift" },
                    "text": text,
                    "amount": count,
                }),
                "",
            );
        }
        "kicks.gifted" => {
            let gift = data.get("gift");
            let amount = gift
                .and_then(|g| g.get("amount"))
                .map(|a| {
                    if a.is_null() {
                        0.0
                    } else {
                        js::number(a).unwrap_or(f64::NAN)
                    }
                })
                .unwrap_or(0.0);
            record_kicks(&packet, data, amount);
            let name = gift
                .and_then(|g| g.get("name"))
                .filter(|n| n.as_str().is_some_and(|n| !n.is_empty()) || n.is_number())
                .map(|n| format!(" ({})", js::string(n)))
                .unwrap_or_default();
            let sender = data.get("sender");
            notice(
                &packet,
                sender,
                json!({
                    "kind": "kicks",
                    "text": tr_count!("app.desktop.notice.kicks", amount, name = display_name(sender), gift = name),
                    "amount": js::json_number(amount),
                }),
                &js::string_or(gift.and_then(|g| g.get("message")), ""),
            );
        }
        _ => {}
    }
}

/// KICKs: the activity feed and, if its alert is on, the queue of the overlay.
fn record_kicks(packet: &Value, data: &Value, amount: f64) {
    let sender = data.get("sender");
    let created_at = date_or_now(data.get("created_at"));
    let sender_id = sender
        .and_then(|s| s.get("user_id"))
        .filter(|id| !id.is_null())
        .map(js::string)
        .unwrap_or_else(|| "anonymous".into());
    let when = data
        .get("created_at")
        .filter(|at| !at.is_null())
        .or_else(|| packet.get("id"))
        .map(js::string)
        .unwrap_or_else(|| "undefined".into());
    // By content, as the notices of the chat: a repeated webhook doesn't duplicate it
    let id = format!("kicks:kick:{sender_id}:{when}");
    if alerts::repository::get(&id).is_some() {
        return;
    }
    let gift = data.get("gift");
    let payload = json!({
        "user": {
            "username": js::string_or(sender.and_then(|s| s.get("username")), ""),
            "displayName": display_name(sender),
            "avatar": js::string_or(sender.and_then(|s| s.get("profile_picture")), ""),
        },
        "kicks": js::json_number(amount),
        "gift": js::string_or(gift.and_then(|g| g.get("name")), ""),
        "message": js::string_or(gift.and_then(|g| g.get("message")), ""),
    });
    timers::on_event(KICK, "kicks", &payload, created_at);
    alerts::create_feed_event(KICK, "kicks", &id, "KickWebhook", payload, created_at);
}

fn notice(packet: &Value, user: Option<&Value>, event: Value, text: &str) {
    let user = user.filter(|u| !u.is_null());
    let data = packet.get("data");
    let user_id = user
        .and_then(|u| u.get("user_id"))
        .filter(|id| !id.is_null());
    let when = data
        .and_then(|d| d.get("created_at"))
        .filter(|at| !at.is_null())
        .or_else(|| packet.get("id").filter(|id| !id.is_null()))
        .map(js::string)
        .unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
    let message = json!({
        // By content and not by the id of the webhook: a repeated subscription doesn't duplicate the notice
        "id": format!(
            "notification:kick:{}:{}:{when}",
            js::string_or(packet.get("type"), "undefined"),
            user_id.map(js::string).unwrap_or_else(|| "anonymous".into())
        ),
        "platform": KICK,
        "system": true,
        "user": js::compact(json!({
            "id": user_id.map(js::string).unwrap_or_default(),
            "username": user.and_then(|u| u.get("username")).filter(|v| !v.is_null()).cloned().unwrap_or(json!("")),
            "displayName": display_name(user),
            "color": user.and_then(|u| u.pointer("/identity/username_color")),
            "profileImageUrl": user
                .and_then(|u| u.get("profile_picture"))
                .filter(|p| p.as_str().is_some_and(|p| !p.is_empty())),
        })),
        "timestamp": date_or_now(data.and_then(|d| d.get("created_at"))),
        "event": event,
        "fragments": if text.trim().is_empty() { json!([]) } else { json!([{ "type": "text", "text": text }]) },
    });
    chat::publish(message);
}

async fn redemption(data: &Value) {
    let id = js::string_or(data.get("id"), "");
    if id.is_empty() {
        return;
    }
    let reward = data.get("reward").cloned().unwrap_or(Value::Null);
    let reward_id = js::string_or(reward.get("id"), "");
    let status = match data.get("status").and_then(Value::as_str) {
        Some("accepted") => "fulfilled",
        Some("rejected") => "canceled",
        _ => "pending",
    };
    let manageable = status == "pending" && is_manageable(&id, &reward_id).await;
    let redeemer = data.get("redeemer").cloned().unwrap_or(Value::Null);
    redemptions::record(
        KICK,
        redemptions::Event {
            redemption: json!({
                "id": id,
                "rewardId": reward_id,
                "rewardTitle": js::string_or(reward.get("title"), tr!("app.desktop.kick.reward")),
                "cost": js::number_or(reward.get("cost"), 0.0),
                "status": status,
                "manageable": manageable,
            }),
            user: js::compact(json!({
                "id": js::string_or(redeemer.get("user_id"), ""),
                "username": js::string_or(redeemer.get("username"), ""),
                "displayName": js::string_or(redeemer.get("username"), tr!("app.desktop.kick.someone")),
                "avatar": redeemer.get("profile_picture").filter(|p| p.as_str().is_some_and(|p| !p.is_empty())),
            })),
            message: js::string_or(data.get("user_input"), ""),
            redeemed_at: date_or_now(data.get("redeemed_at")),
            color: None,
        },
    );
}

/// Kick only lets accept or reject the redemptions of the rewards created by the app (reward.can_manage).
async fn is_manageable(redemption_id: &str, reward_id: &str) -> bool {
    if let Some(cached) = EVENTS_STATE.lock().unwrap().manageable.get(reward_id) {
        return *cached;
    }
    match request(
        Method::GET,
        &format!("/channels/rewards/redemptions?id={}", encode(redemption_id)),
        None,
    )
    .await
    {
        Ok(result) => {
            let manageable = result
                .get("data")
                .and_then(Value::as_array)
                .is_some_and(|groups| {
                    groups
                        .iter()
                        .any(|g| g.pointer("/reward/can_manage") == Some(&Value::Bool(true)))
                });
            EVENTS_STATE
                .lock()
                .unwrap()
                .manageable
                .insert(reward_id.to_string(), manageable);
            manageable
        }
        Err(error) => {
            tracing::warn!(
                "[KickEvents] No se pudo comprobar si la recompensa se puede gestionar (¿falta channel:rewards:read?): {error:#}"
            );
            false
        }
    }
}

/// Accepting or rejecting (gives the points back). Requires channel:rewards:write.
pub async fn resolve_redemption(id: &str, complete: bool) -> anyhow::Result<()> {
    let result = request(
        Method::POST,
        &format!(
            "/channels/rewards/redemptions/{}",
            if complete { "accept" } else { "reject" }
        ),
        Some(json!({ "ids": [id] })),
    )
    .await?;
    // Kick answers 200 with the list of the failed ones
    let failure = result
        .get("data")
        .and_then(Value::as_array)
        .and_then(|items| {
            items
                .iter()
                .find(|item| item.get("id").and_then(Value::as_str) == Some(id))
        });
    if let Some(failure) = failure {
        let reason = match failure.get("reason").and_then(Value::as_str) {
            Some("NOT_PENDING") => {
                tr!("app.desktop.kick.theRedeemedRewardIsNoLongerPending").to_string()
            }
            Some("NOT_FOUND") => tr!("app.desktop.kick.kickCantFindTheRedeemedReward").to_string(),
            Some("NOT_OWNED") => {
                tr!("app.desktop.kick.thisRewardWasntCreatedByWavynKick").to_string()
            }
            _ if complete => tr!("app.desktop.kick.acceptFailed").to_string(),
            _ => tr!("app.desktop.kick.rejectFailed").to_string(),
        };
        return Err(user_error(400, reason));
    }
    Ok(())
}

// ── Ad breaks ────────────────────────────────────────────────────────────────────────────────────────────────────────

/// The shortest and the longest ad break of Kick, in seconds.
pub const AD_BREAK_SECONDS: (i64, i64) = (7, 90);

/// What Kick answers when it doesn't start the ad break, for the user.
fn ad_break_error(details: &str) -> Option<&'static str> {
    [
        (
            "CHANNEL_IS_NOT_LIVE",
            tr!("desktop.kick.theChannelIsNotLive"),
        ),
        (
            "CHANNEL_NOT_OPTED_IN",
            tr!("desktop.kick.theChannelDoesntHaveKickAdsTurned"),
        ),
        (
            "ADS_BLOCKED",
            tr!("desktop.kick.kickHasBlockedAdsOnThisChannel"),
        ),
        (
            "ADS_RESTRICTED",
            tr!("desktop.kick.kickDoesntAllowAdsOnThisChannel"),
        ),
        (
            "AD_BREAK_ACTIVE",
            tr!("desktop.kick.anAdBreakIsAlreadyRunning"),
        ),
        (
            "MAX_AD_BREAKS_REACHED",
            tr!("desktop.kick.thereAreNoAdBreaksLeftThe"),
        ),
        (
            "AUTO_ADS_ACTIVE",
            tr!("desktop.kick.theChannelHasAutomaticAdsKickDoesnt"),
        ),
    ]
    .into_iter()
    .find(|(code, _)| details.contains(code))
    .map(|(_, message)| message)
}

/// Starts an ad break on the channel of the account. Answers how many are left.
pub async fn start_ad_break(seconds: i64) -> anyhow::Result<Option<i64>> {
    let (min, max) = AD_BREAK_SECONDS;
    if !(min..=max).contains(&seconds) {
        return Err(user_error(
            400,
            tr!(
                "desktop.kick.onKickAdBreaksLastFromTo",
                min = min,
                max = max
            ),
        ));
    }
    // Without the permission, Kick answers 401 and the account would be disconnected: it is checked first.
    if !granted_scopes().await?.iter().any(|s| s == ADS_SCOPE) {
        return Err(user_error(
            403,
            tr!("app.desktop.kick.toStartAdBreaksReconnectKickAnd"),
        ));
    }
    let body = json!({
        "break_duration_seconds": seconds,
        "id": uuid::Uuid::new_v4().to_string(),
    });
    match request(Method::POST, "/ads/ad-break", Some(body)).await {
        Ok(response) => Ok(response
            .pointer("/data/remaining_ad_breaks")
            .and_then(Value::as_i64)),
        Err(e) => match ad_break_error(&format!("{e:#}")) {
            Some(message) => Err(user_error(409, message)),
            None => Err(e),
        },
    }
}

// ── Bans ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/// A ban or a timeout notified by Kick (moderation.banned): a timeout has `expires_at`, a ban doesn't.
fn parse_banned(id: &str, data: &Value, now: i64) -> Option<viewer::Sanction<'static>> {
    let text = |value: Option<&Value>| {
        value
            .and_then(Value::as_str)
            .filter(|v| !v.is_empty())
            .map(String::from)
    };
    let user = data.get("banned_user")?;
    let user_id = js::string_or(user.get("user_id"), "");
    if user_id.is_empty() {
        return None;
    }
    let metadata = data.get("metadata");
    let expires = text(metadata.and_then(|m| m.get("expires_at")))
        .as_deref()
        .and_then(js::parse_date);
    let start = text(metadata.and_then(|m| m.get("created_at")))
        .as_deref()
        .and_then(js::parse_date)
        .unwrap_or(now);
    Some(viewer::Sanction {
        id: if id.is_empty() {
            format!("kick-ban-{user_id}-{now}")
        } else {
            format!("kick-{id}")
        },
        platform: KICK,
        action: if expires.is_some() { "timeout" } else { "ban" },
        user_id,
        user_name: text(user.get("username")),
        moderator: text(data.get("moderator").and_then(|m| m.get("username"))),
        seconds: expires.map(|at| ((at - start) as f64 / 1000.0).round().max(1.0) as i64),
        detail: text(metadata.and_then(|m| m.get("reason"))),
        reference: None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_bans_of_kick_are_read() {
        let data = json!({
            "moderator": { "user_id": 1, "username": "Mod" },
            "banned_user": { "user_id": 22, "username": "Pesado" },
            "metadata": {
                "reason": "spam",
                "created_at": "2025-01-14T16:08:05Z",
                "expires_at": "2025-01-14T16:10:05Z"
            }
        });
        let timeout = parse_banned("abc", &data, 0).unwrap();
        assert_eq!(timeout.id, "kick-abc");
        assert_eq!(timeout.action, "timeout");
        assert_eq!(timeout.user_id, "22");
        assert_eq!(timeout.user_name.as_deref(), Some("Pesado"));
        assert_eq!(timeout.moderator.as_deref(), Some("Mod"));
        assert_eq!(timeout.seconds, Some(120));
        assert_eq!(timeout.detail.as_deref(), Some("spam"));

        let mut data = data;
        data["metadata"]["expires_at"] = Value::Null;
        let ban = parse_banned("abc", &data, 0).unwrap();
        assert_eq!(ban.action, "ban");
        assert_eq!(ban.seconds, None);

        assert!(parse_banned("abc", &json!({ "banned_user": {} }), 0).is_none());
    }

    #[test]
    fn the_errors_of_the_ad_breaks_are_explained() {
        assert_eq!(
            ad_break_error(r#"Error de Kick (409): {"data":"AD_BREAK_ACTIVE","message":""}"#),
            Some("Ya hay una pausa publicitaria en marcha.")
        );
        assert_eq!(ad_break_error("Error de Kick (500): boom"), None);
    }

    #[test]
    fn the_fields_of_a_reward_are_checked() {
        let fields = reward_fields(
            &json!({ "title": " Hidrátate ", "cost": 100, "color": "#00e701", "paused": true }),
            true,
        )
        .unwrap();
        assert_eq!(
            fields,
            json!({ "title": "Hidrátate", "cost": 100, "background_color": "#00e701" })
        );
        assert!(reward_fields(&json!({ "title": "Sin coste" }), true).is_err());
        assert!(reward_fields(&json!({ "title": "x", "cost": 0 }), true).is_err());
        assert!(reward_fields(&json!({ "color": "verde" }), false).is_err());
        assert_eq!(
            reward_fields(&json!({ "paused": true }), false).unwrap(),
            json!({ "is_paused": true })
        );
        assert!(reward_fields(&json!({}), false).is_err());
    }
}
