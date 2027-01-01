//! StreamElements of each platform: the account (JWT, channel, user), its API, the realtime (astro) with the activities
//! (alerts) and the chat, and the recovery of the activities missed while the app was closed or the realtime was down.

use crate::i18n::tr;
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{LazyLock, Mutex};
use std::time::Duration;

use futures_util::{SinkExt, StreamExt};
use rusqlite::{OptionalExtension, params};
use serde_json::{Value, json};
use tokio_tungstenite::tungstenite::Message;

use super::{PLATFORMS, alerts, chat, db, http, js, settings, status, timers};

pub const API: &str = "https://api.streamelements.com/kappa/v2";

// ── The account ──────────────────────────────────────────────────────────────────────────────────────────────────────

fn field(platform: &str, name: &str) -> Option<String> {
    settings::get(&settings::se_key(platform, name))
}

fn set_field(platform: &str, name: &str, value: &str) {
    settings::set_logged(&settings::se_key(platform, name), value);
}

pub fn jwt(platform: &str) -> Option<String> {
    field(platform, "jwt")
}

pub fn channel(platform: &str) -> Option<String> {
    field(platform, "channel")
}

/// The user of the account (UserProfile), or null if it isn't saved.
pub fn user(platform: &str) -> Value {
    let (Some(id), Some(login), Some(display_name)) = (
        field(platform, "user_id").filter(|v| !v.is_empty()),
        field(platform, "login").filter(|v| !v.is_empty()),
        field(platform, "display_name").filter(|v| !v.is_empty()),
    ) else {
        return Value::Null;
    };
    json!({
        "id": id,
        "login": login,
        "displayName": display_name,
        "broadcasterType": "",
        "profileImageUrl": field(platform, "profile_image_url").unwrap_or_default(),
    })
}

pub fn save_user(platform: &str, user: &Value) {
    for (key, name) in [
        ("id", "user_id"),
        ("login", "login"),
        ("displayName", "display_name"),
        ("profileImageUrl", "profile_image_url"),
    ] {
        set_field(platform, name, &js::string_or(user.get(key), ""));
    }
}

pub fn clear_user(platform: &str) {
    for name in ["user_id", "login", "display_name", "profile_image_url"] {
        settings::remove(&settings::se_key(platform, name));
    }
}

/// `Number(expires_at ?? null)`: 0 without a value, null if it isn't a number.
pub fn widget_expires_at(platform: &str) -> Value {
    match field(platform, "widget_moderation_expires_at") {
        None => json!(0),
        Some(text) => js::number_from_str(&text)
            .map(js::json_number)
            .unwrap_or(Value::Null),
    }
}

fn last_sync(platform: &str) -> i64 {
    js::number_or_zero(field(platform, "last_sync").as_deref()) as i64
}

fn recovery_months() -> u32 {
    settings::get(settings::RECOVERY_MONTHS)
        .and_then(|v| js::number_from_str(&v))
        .filter(|n| n.is_finite() && *n >= 0.0)
        .map(|n| n as u32)
        .unwrap_or(3)
}

/// Without a sync point, the recovery starts the configured months ago.
fn initialize_sync_point(platform: &str) {
    if last_sync(platform) > 0 {
        return;
    }
    let now = chrono::Local::now();
    let start = now
        .checked_sub_months(chrono::Months::new(recovery_months()))
        .unwrap_or(now);
    set_field(platform, "last_sync", &start.timestamp_millis().to_string());
}

// ── The API ──────────────────────────────────────────────────────────────────────────────────────────────────────────

async fn request(endpoint: &str, platform: &str, token: Option<&str>) -> anyhow::Result<Value> {
    let token = match token {
        Some(token) => token.to_string(),
        None => jwt(platform).ok_or_else(|| {
            anyhow::anyhow!(tr!(
                "app.desktop.streamelements.jwtNotSet",
                platform = platform
            ))
        })?,
    };
    let response = http()
        .get(format!("{API}{endpoint}"))
        .bearer_auth(token)
        .timeout(Duration::from_secs(30))
        .send()
        .await?;
    if !response.status().is_success() {
        anyhow::bail!("{}", response.text().await.unwrap_or_default());
    }
    Ok(response.json().await?)
}

const RECOVERY_TYPES: [&str; 8] = [
    "follow",
    "subscriber",
    "communityGiftPurchase",
    "cheer",
    "raid",
    "tip",
    "sponsor",
    "superchat",
];

/// The activities that StreamElements also sends and have no alert in the app: they are skipped, it isn't an error.
const TYPES_WITHOUT_ALERT: [&str; 3] = ["redemption", "merch", "host"];

async fn activities(
    platform: &str,
    channel: &str,
    after: i64,
    before: i64,
) -> anyhow::Result<Vec<Value>> {
    let mut query = vec![
        ("limit".to_string(), "100".to_string()),
        ("after".into(), js::iso_date(after)),
        ("before".into(), js::iso_date(before)),
    ];
    // One parameter per type: separated by commas the API answers nothing
    query.extend(
        RECOVERY_TYPES
            .iter()
            .map(|t| ("types".to_string(), t.to_string())),
    );
    let query = query
        .iter()
        .map(|(k, v)| {
            format!(
                "{k}={}",
                percent_encoding::utf8_percent_encode(v, percent_encoding::NON_ALPHANUMERIC)
            )
        })
        .collect::<Vec<_>>()
        .join("&");
    let channel =
        percent_encoding::utf8_percent_encode(channel, percent_encoding::NON_ALPHANUMERIC);
    match request(&format!("/activities/{channel}?{query}"), platform, None).await? {
        Value::Array(items) => Ok(items),
        _ => Ok(Vec::new()),
    }
}

pub async fn current_user(platform: &str, token: Option<&str>) -> anyhow::Result<Value> {
    request("/users/current", platform, token).await
}

/// The user of a JWT and its channels of the platform (an error if it has none).
pub async fn test_connection(platform: &str, token: &str) -> anyhow::Result<(Value, Vec<Value>)> {
    let user = current_user(platform, Some(token)).await?;
    let channels: Vec<Value> = user
        .get("channels")
        .and_then(Value::as_array)
        .map(|channels| {
            channels
                .iter()
                .filter(|c| c.get("provider").and_then(Value::as_str) == Some(platform))
                .cloned()
                .collect()
        })
        .unwrap_or_default();
    tracing::info!(
        "StreamElements: {platform} user {} has {} channels.",
        js::string_or(user.get("username"), ""),
        channels.len()
    );
    if channels.is_empty() {
        anyhow::bail!(tr!(
            "app.desktop.streamelements.thisJwtDoesntHaveAnyChannel",
            platform = platform
        ));
    }
    Ok((user, channels))
}

// ── The activities ───────────────────────────────────────────────────────────────────────────────────────────────────

/// A recovered activity older than this isn't shown in the overlay: it only stays in the feed and the history.
const RECOVERED_ALERT_WINDOW_MS: i64 = 5 * 60 * 1000;

/// The alert of an activity (StreamElementsActivityMapper): its type and payload.
fn map_activity(platform: &str, activity: &Value) -> Option<(&'static str, Value)> {
    let empty = json!({});
    let data = activity.get("data").unwrap_or(&empty);
    let text = |key: &str, fallback: &str| js::string_or(data.get(key), fallback);
    let user = json!({
        "username": text("username", ""),
        "displayName": text("displayName", ""),
        "avatar": text("avatar", ""),
    });
    let kind = activity
        .get("type")
        .and_then(Value::as_str)
        .unwrap_or_default();
    Some(match (platform, kind) {
        ("twitch", "follow") | ("kick", "follow") | ("youtube", "subscriber") => {
            ("follow", json!({ "user": user }))
        }
        ("twitch", "subscriber") | ("kick", "subscriber") | ("youtube", "sponsor") => {
            let prime = data.get("tier").and_then(Value::as_str) == Some("prime");
            (
                if prime {
                    "subscribe-prime"
                } else {
                    "subscribe"
                },
                json!({
                    "user": user,
                    "tier": text("tier", "").replacen("000", "", 1),
                    "months": js::number_or(data.get("amount"), 1.0),
                    "message": text("message", ""),
                }),
            )
        }
        ("twitch", "cheer") => (
            "cheer",
            json!({ "user": user, "bits": js::number_or(data.get("amount"), 0.0), "message": text("message", "") }),
        ),
        ("twitch", "raid") => (
            "raid",
            json!({ "user": user, "viewers": js::number_or(data.get("amount"), 0.0) }),
        ),
        ("twitch", "tip") | ("kick", "tip") | ("youtube", "tip") | ("youtube", "superchat") => (
            "tip",
            json!({
                "user": user,
                "amount": js::number_or(data.get("amount"), 0.0),
                "currency": text("currency", "€"),
                "message": text("message", ""),
            }),
        ),
        (_, "communityGiftPurchase") => (
            "subscribe-gifted",
            json!({ "user": user, "count": js::number_or(data.get("amount"), 0.0) }),
        ),
        _ => return None,
    })
}

/// Saves the id of an event of a provider: false if it was already processed.
pub fn record_external_event(provider: &str, platform: &str, kind: &str, id: &str) -> bool {
    let result = db::with(|db| {
        let exists = db
            .prepare_cached(
                "SELECT 1 FROM external_events WHERE provider = ? AND platform = ? AND type = ? AND event_id = ? LIMIT 1",
            )?
            .query_row(params![provider, platform, kind, id], |_| Ok(()))
            .optional()?
            .is_some();
        if exists {
            return Ok(false);
        }
        db.prepare_cached(
            "INSERT INTO external_events(provider, platform, type, event_id, created_at) VALUES(?,?,?,?,?)",
        )?
        .execute(params![provider, platform, kind, id, db::now_ms()])?;
        Ok(true)
    });
    result.unwrap_or_else(|e| {
        tracing::error!("[ExternalEvents] {e}");
        false
    })
}

/// Turns an activity into an alert (false if it was already processed or has no alert).
fn process_activity(platform: &str, activity: &Value, recovered: bool) -> bool {
    let kind = js::string_or(activity.get("type"), "");
    let Some((alert_kind, payload)) = map_activity(platform, activity) else {
        if TYPES_WITHOUT_ALERT.contains(&kind.as_str()) {
            tracing::info!("[SE:{platform}] Actividad sin alerta: {kind}.");
            return false;
        }
        super::crash_log(
            "streamelements",
            platform,
            &kind,
            &format!("No existe un mapper de alerta para el evento \"{kind}\"."),
            activity,
        );
        return false;
    };
    let id = js::string_or(activity.get("_id"), "undefined");
    if !record_external_event("streamelements", platform, &kind, &id) {
        return false;
    }
    let provider = if activity.get("isMock").and_then(Value::as_bool) == Some(true) {
        "StreamElementsTest"
    } else {
        "StreamElements"
    };
    // The time of the event, not when it reaches the app
    let now = db::now_ms();
    let created_at = activity
        .get("createdAt")
        .and_then(Value::as_str)
        .and_then(js::parse_date)
        .map(|at| at.min(now))
        .unwrap_or(now);
    if !alerts::is_test_provider(provider) {
        timers::on_activity(platform, alert_kind, &payload, activity, created_at);
    }
    if recovered && now - created_at > RECOVERED_ALERT_WINDOW_MS {
        alerts::create_past(platform, alert_kind, provider, payload, created_at);
    } else {
        alerts::create(
            platform,
            alert_kind,
            provider,
            payload,
            None,
            Some(created_at),
        );
    }
    true
}

// ── The recovery ─────────────────────────────────────────────────────────────────────────────────────────────────────

static RECOVERY_RUNNING: AtomicBool = AtomicBool::new(false);
static RECOVERING: LazyLock<Mutex<HashSet<&'static str>>> = LazyLock::new(Default::default);

struct Recovery {
    started_at: i64,
    total: i64,
    imported: i64,
    skipped: i64,
    error: Option<String>,
}

async fn recover(platform: &'static str) -> Recovery {
    let started_at = db::now_ms();
    initialize_sync_point(platform);
    let mut result = Recovery {
        started_at,
        total: 0,
        imported: 0,
        skipped: 0,
        error: None,
    };
    let Some(channel) = channel(platform) else {
        return result;
    };
    let after = last_sync(platform);
    let mut before = db::now_ms();
    let mut newest: Option<Value> = None;
    loop {
        let page = match activities(platform, &channel, after, before).await {
            Ok(page) => page,
            Err(e) => {
                return Recovery {
                    total: 0,
                    imported: 0,
                    skipped: 0,
                    error: Some(e.to_string()),
                    ..result
                };
            }
        };
        result.total += page.len() as i64;
        for activity in &page {
            let processed = std::panic::catch_unwind(|| process_activity(platform, activity, true));
            if processed.unwrap_or(false) {
                result.imported += 1;
            } else {
                result.skipped += 1;
            }
        }
        if newest.is_none() {
            newest = page.first().cloned();
        }
        if page.len() != 100 {
            break;
        }
        let oldest = page
            .last()
            .and_then(|a| a.get("createdAt"))
            .and_then(Value::as_str)
            .and_then(js::parse_date);
        match oldest {
            Some(oldest) => before = oldest - 1,
            None => break,
        }
    }
    if let Some(newest) = newest {
        if let Some(at) = newest
            .get("createdAt")
            .and_then(Value::as_str)
            .and_then(js::parse_date)
        {
            set_field(platform, "last_sync", &at.to_string());
        }
        set_field(
            platform,
            "last_event_id",
            &js::string_or(newest.get("_id"), "undefined"),
        );
    }
    result
}

fn save_recovery(platform: &str, result: &Recovery) {
    let finished_at = db::now_ms();
    let (total, imported, skipped) = if result.error.is_some() {
        (0, 0, 0)
    } else {
        (result.total, result.imported, result.skipped)
    };
    let saved = db::with(|db| {
        db.prepare_cached(
            "INSERT INTO recovery_history(provider, platform, started_at, finished_at, duration, total, imported, skipped, success, error)
             VALUES(?,?,?,?,?,?,?,?,?,?)",
        )?
        .execute(params![
            "streamelements",
            platform,
            result.started_at,
            finished_at,
            finished_at - result.started_at,
            total,
            imported,
            skipped,
            result.error.is_none() as i64,
            result.error,
        ])
    });
    if let Err(e) = saved {
        tracing::error!("[StreamElements] No se pudo guardar la recuperación: {e}");
    }
    if result.error.is_none() {
        set_field(platform, "last_recovery", &finished_at.to_string());
    }
}

/// On start: the activities of every platform since its last sync.
async fn recover_all() {
    if RECOVERY_RUNNING.swap(true, Ordering::SeqCst) {
        return;
    }
    for platform in PLATFORMS {
        if channel(platform).is_none() {
            tracing::info!("[StreamElements:{platform}] No configurado, omitiendo recuperación.");
            continue;
        }
        let result = recover(platform).await;
        save_recovery(platform, &result);
        if let Some(error) = &result.error {
            tracing::warn!("[StreamElements:{platform}] Error en la recuperación: {error}");
        }
        tracing::info!(
            "[StreamElements:{platform}] Recuperación finalizada ({}/{})",
            result.imported,
            result.total
        );
    }
    RECOVERY_RUNNING.store(false, Ordering::SeqCst);
}

/// After the realtime comes back: the activities that arrived while it was down (the processed ones are skipped).
async fn recover_platform(platform: &'static str) {
    if RECOVERY_RUNNING.load(Ordering::SeqCst) || channel(platform).is_none() {
        return;
    }
    if !RECOVERING.lock().unwrap().insert(platform) {
        return;
    }
    let result = recover(platform).await;
    save_recovery(platform, &result);
    tracing::info!(
        "[StreamElements:{platform}] Recuperación tras reconectar ({}/{})",
        result.imported,
        result.total
    );
    RECOVERING.lock().unwrap().remove(platform);
}

// ── The realtime ─────────────────────────────────────────────────────────────────────────────────────────────────────

const ASTRO_URL: &str = "wss://astro.streamelements.com/";
/// A ping every 30 s: without its pong before the next one, the connection is dead even if it isn't closed.
const HEARTBEAT_INTERVAL: Duration = Duration::from_secs(30);
/// Without "welcome" nor an answer to the subscriptions in this time: it is tried again.
const AUTH_TIMEOUT: Duration = Duration::from_secs(20);
/// The waits between retries after losing the connection (the last one repeats).
const RECONNECT_DELAYS_MS: [u64; 5] = [2000, 5000, 10_000, 30_000, 60_000];

#[derive(Default)]
struct Connection {
    /// The socket of now (its number): the tasks of a replaced or closed one do nothing.
    current: Option<u64>,
    task: Option<tokio::task::JoinHandle<()>>,
    connected: bool,
    authenticated: bool,
    error: Option<String>,
    last_message_at: Option<i64>,
    attempts: usize,
    reconnect: Option<tokio::task::JoinHandle<()>>,
    retry_at: Option<i64>,
    /// A connection that worked fell: when it comes back, the missed activities are recovered.
    recover_on_connect: bool,
}

static CONNECTIONS: LazyLock<Mutex<HashMap<&'static str, Connection>>> =
    LazyLock::new(Default::default);
static SOCKETS: AtomicU64 = AtomicU64::new(0);

/// Changes the connection of a platform if that socket is still the current one.
fn with_current<R>(
    platform: &str,
    socket: u64,
    change: impl FnOnce(&mut Connection) -> R,
) -> Option<R> {
    let mut connections = CONNECTIONS.lock().unwrap();
    let connection = connections.get_mut(platform)?;
    (connection.current == Some(socket)).then(|| change(connection))
}

fn clear_reconnect(connection: &mut Connection) {
    if let Some(task) = connection.reconnect.take() {
        task.abort();
    }
    connection.retry_at = None;
}

fn reset_socket(connection: &mut Connection) {
    connection.current = None;
    connection.task = None;
    connection.connected = false;
    connection.authenticated = false;
}

fn initialize_platform(platform: &'static str) {
    {
        let mut connections = CONNECTIONS.lock().unwrap();
        let connection = connections.entry(platform).or_default();
        if connection.current.is_some() {
            return;
        }
        clear_reconnect(connection);
        let (Some(jwt), Some(channel)) = (jwt(platform), channel(platform)) else {
            connection.error = None;
            return;
        };
        let socket = SOCKETS.fetch_add(1, Ordering::SeqCst) + 1;
        connection.current = Some(socket);
        connection.connected = false;
        connection.authenticated = false;
        connection.task = Some(tokio::spawn(run(platform, socket, jwt, channel)));
    }
    status::notify_changed();
}

async fn run(platform: &'static str, socket: u64, jwt: String, channel: String) {
    session(platform, socket, &jwt, &channel).await;
    let closed = with_current(platform, socket, |connection| {
        if connection.authenticated {
            connection.recover_on_connect = true;
        }
        connection.error.get_or_insert_with(|| {
            tr!("app.desktop.streamelements.theConnectionToStreamelementsWasLostIt").into()
        });
        reset_socket(connection);
        schedule_reconnect(platform, connection);
    });
    if closed.is_some() {
        status::notify_changed();
    }
}

fn subscribe_message(topic: &str, jwt: &str, channel: &str) -> Message {
    let payload = json!({
        "type": "subscribe",
        "nonce": uuid::Uuid::new_v4().to_string(),
        "data": { "topic": topic, "room": channel, "token": jwt, "token_type": "jwt" },
    });
    Message::text(payload.to_string())
}

/// One connection to astro, until it closes or stops answering.
async fn session(platform: &'static str, socket: u64, jwt: &str, channel: &str) {
    let stream = match tokio_tungstenite::connect_async(ASTRO_URL).await {
        Ok((stream, _)) => stream,
        Err(e) => {
            tracing::warn!("[SE:{platform}] Conexión perdida ({e}): se reconecta.");
            with_current(platform, socket, |c| {
                c.error = Some(
                    tr!("app.desktop.streamelements.cantConnectToStreamelementsItWillBe").into(),
                )
            });
            return;
        }
    };
    let opened = with_current(platform, socket, |c| {
        c.connected = true;
        c.last_message_at = Some(db::now_ms());
    });
    if opened.is_none() {
        return;
    }
    status::notify_changed();

    let (mut sink, mut source) = stream.split();
    let mut heartbeat = tokio::time::interval_at(
        tokio::time::Instant::now() + HEARTBEAT_INTERVAL,
        HEARTBEAT_INTERVAL,
    );
    let auth_deadline = tokio::time::sleep(AUTH_TIMEOUT);
    tokio::pin!(auth_deadline);
    let mut awaiting_pong = false;
    let mut authenticated = false;

    loop {
        tokio::select! {
            message = source.next() => {
                let text = match message {
                    Some(Ok(Message::Text(text))) => text.to_string(),
                    Some(Ok(Message::Pong(_))) => {
                        awaiting_pong = false;
                        continue;
                    }
                    Some(Ok(Message::Close(frame))) => {
                        let (code, reason) = frame
                            .map(|f| (u16::from(f.code), f.reason.to_string()))
                            .unwrap_or((1005, String::new()));
                        tracing::warn!("[SE:{platform}] Closed ({code}) {reason}");
                        return;
                    }
                    Some(Ok(_)) => continue,
                    Some(Err(e)) => {
                        tracing::warn!("[SE:{platform}] Conexión perdida ({e}): se reconecta.");
                        with_current(platform, socket, |c| {
                            c.error = Some(tr!("app.desktop.streamelements.cantConnectToStreamelementsItWillBe").into())
                        });
                        return;
                    }
                    None => {
                        tracing::warn!("[SE:{platform}] Closed (1006)");
                        return;
                    }
                };
                if with_current(platform, socket, |c| c.last_message_at = Some(db::now_ms())).is_none() {
                    return;
                }
                let Ok(packet) = serde_json::from_str::<Value>(&text) else {
                    continue;
                };
                match packet.get("type").and_then(Value::as_str) {
                    Some("welcome") => {
                        for topic in ["channel.activities", "channel.chat.message"] {
                            if sink.send(subscribe_message(topic, jwt, channel)).await.is_err() {
                                return;
                            }
                        }
                    }
                    Some("response") => {
                        if let Some(error) = packet.get("error").filter(|e| !e.is_null() && e != &&json!("") && e != &&json!(false)) {
                            let data = packet.get("data").cloned().unwrap_or_default();
                            tracing::error!("[SE:{platform}] {error} {data}");
                            // The technical detail stays in the log; the users see the dashboard
                            with_current(platform, socket, |c| {
                                c.error = Some(tr!("app.desktop.streamelements.streamelementsRejectedTheConnectionReconnectTheStreamelements").into())
                            });
                            status::notify_changed();
                            continue;
                        }
                        if !authenticated {
                            authenticated = true;
                            on_authenticated(platform, socket);
                        }
                    }
                    Some("message") => {
                        let data = packet.get("data").cloned().unwrap_or(Value::Null);
                        match packet.get("topic").and_then(Value::as_str) {
                            Some("channel.activities") => {
                                if std::panic::catch_unwind(|| process_activity(platform, &data, false)).is_err() {
                                    tracing::error!("[SE:{platform}] Error procesando una actividad.");
                                }
                            }
                            Some("channel.chat.message") => chat::process(platform, data),
                            _ => {}
                        }
                    }
                    _ => {}
                }
            }
            _ = heartbeat.tick() => {
                if awaiting_pong {
                    tracing::warn!("[SE:{platform}] Sin respuesta al ping: se reconecta.");
                    with_current(platform, socket, |c| {
                        c.error = Some(tr!("app.desktop.streamelements.streamelementsStoppedRespondingItWillBeRetried").into())
                    });
                    return;
                }
                awaiting_pong = true;
                if sink.send(Message::Ping(Default::default())).await.is_err() {
                    return;
                }
            }
            _ = &mut auth_deadline, if !authenticated => {
                with_current(platform, socket, |c| {
                    c.error = Some(tr!("app.desktop.streamelements.streamelementsIsNotRespondingItWillBe").into())
                });
                return;
            }
        }
    }
}

fn on_authenticated(platform: &'static str, socket: u64) {
    let recover = with_current(platform, socket, |c| {
        c.authenticated = true;
        c.error = None;
        c.attempts = 0;
        std::mem::take(&mut c.recover_on_connect)
    });
    if recover == Some(true) {
        tracing::info!("[SE:{platform}] Reconectado: recuperando las actividades perdidas.");
        tokio::spawn(recover_platform(platform));
    }
    status::notify_changed();
}

fn schedule_reconnect(platform: &'static str, connection: &mut Connection) {
    clear_reconnect(connection);
    let delay = RECONNECT_DELAYS_MS[connection.attempts.min(RECONNECT_DELAYS_MS.len() - 1)];
    connection.attempts += 1;
    connection.retry_at = Some(db::now_ms() + delay as i64);
    connection.reconnect = Some(tokio::spawn(async move {
        tokio::time::sleep(Duration::from_millis(delay)).await;
        if let Some(connection) = CONNECTIONS.lock().unwrap().get_mut(platform) {
            connection.reconnect = None;
            connection.retry_at = None;
        }
        initialize_platform(platform);
    }));
}

/// A manual close: it doesn't connect again by itself.
fn disconnect_platform(platform: &str) {
    let mut connections = CONNECTIONS.lock().unwrap();
    let Some(connection) = connections.get_mut(platform) else {
        return;
    };
    clear_reconnect(connection);
    if let Some(task) = connection.task.take() {
        task.abort();
    }
    reset_socket(connection);
    connection.error = None;
    connection.attempts = 0;
}

fn platforms_of(platform: Option<&str>) -> Vec<&'static str> {
    PLATFORMS
        .into_iter()
        .filter(|p| platform.is_none_or(|only| only == *p))
        .collect()
}

pub fn disconnect(platform: Option<&str>) {
    for platform in platforms_of(platform) {
        disconnect_platform(platform);
    }
    status::notify_changed();
}

/// Connects again (the account changed, or from the dashboard). With `recover`, the activities that could have been
/// missed are recovered when it connects.
pub fn reconnect(platform: Option<&str>, recover: bool) {
    for platform in platforms_of(platform) {
        disconnect_platform(platform);
        if recover {
            CONNECTIONS
                .lock()
                .unwrap()
                .entry(platform)
                .or_default()
                .recover_on_connect = true;
        }
        initialize_platform(platform);
    }
    status::notify_changed();
}

/// Refreshing the status: a stopped connection (without a socket nor a pending retry) connects again; one that works or
/// is reconnecting isn't touched.
pub fn ensure_connected(platform: &str) {
    let Some(platform) = platforms_of(Some(platform)).into_iter().next() else {
        return;
    };
    {
        let connections = CONNECTIONS.lock().unwrap();
        if let Some(c) = connections.get(platform)
            && (c.current.is_some() || c.reconnect.is_some())
        {
            return;
        }
    }
    initialize_platform(platform);
}

/// The realtime part of the platform status.
pub fn realtime_status(platform: &str) -> Value {
    let connections = CONNECTIONS.lock().unwrap();
    let Some(c) = connections.get(platform) else {
        return json!({
            "connected": false, "authenticated": false, "reconnecting": false,
            "error": null, "lastMessageAt": null, "retryAt": null,
        });
    };
    json!({
        "connected": c.connected,
        "authenticated": c.authenticated,
        "reconnecting": !c.authenticated && (c.reconnect.is_some() || c.attempts > 0),
        "error": if c.authenticated { None } else { c.error.clone() },
        "lastMessageAt": c.last_message_at,
        "retryAt": c.retry_at,
    })
}

/// Starts the realtime of every platform, then recovers the missed activities.
pub async fn initialize() {
    for platform in PLATFORMS {
        initialize_platform(platform);
    }
    recover_all().await;
}

pub fn shutdown() {
    disconnect(None);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_recovered_types_have_an_alert() {
        for kind in RECOVERY_TYPES {
            let activity = json!({ "type": kind });
            assert!(
                PLATFORMS
                    .iter()
                    .any(|platform| map_activity(platform, &activity).is_some()),
                "{kind}"
            );
        }
    }

    #[test]
    fn the_types_without_alert_are_not_mapped() {
        for kind in TYPES_WITHOUT_ALERT {
            let activity = json!({ "type": kind });
            for platform in PLATFORMS {
                assert!(map_activity(platform, &activity).is_none(), "{kind}");
                assert!(!process_activity(platform, &activity, false), "{kind}");
            }
        }
    }
}
