//! The API of the app (/api, in the router of web.rs): the same routes and answers the Node server had
//! (server/http/api/**/route.ts).

use crate::i18n::tr;
use std::collections::HashSet;
use std::time::Duration;

use axum::Router;
use axum::body::Bytes;
use axum::extract::{DefaultBodyLimit, Multipart, Path, Query};
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use axum::routing::{any, delete, get, patch, post, put};
use serde_json::{Value, json};

use super::{
    BACKEND, KICK, PLATFORMS, TWITCH, UserError, YOUTUBE, alerts, chat, commands, db, host, http,
    is_platform, js, kick, oauth, pages, programs, redemptions, settings, status, storage,
    streamelements, timers, tts, twitch, update, viewer, youtube,
};

type Params = Query<std::collections::HashMap<String, String>>;

pub fn router<S: Clone + Send + Sync + 'static>() -> Router<S> {
    let mut router = Router::new()
        .route("/api/activity-feed", get(activity_feed))
        .route("/api/alerts", get(alerts_list))
        .route("/api/alerts/scheduler", get(scheduler))
        .route("/api/alerts/{id}/cancel", post(alert_cancel))
        .route("/api/alerts/{id}/replay", post(alert_replay))
        .route("/api/app-presence", get(presence_get).post(presence_post))
        .route("/api/assets", get(assets_list))
        .route("/api/assets/delete/{id}", delete(asset_delete))
        .route("/api/assets/rename/{id}", patch(asset_rename))
        .route("/api/assets/upload", post(asset_upload))
        .route("/api/assets/{kind}/{file}", get(asset_file))
        .route("/api/changelog", get(changelog))
        .route("/api/changelog/{version}", get(changelog_version))
        .route("/api/chat/reply", post(chat_reply))
        .route("/api/chat/send", post(chat_send))
        .route("/api/chat/command", post(chat_command))
        .route(
            "/api/chat/commands",
            get(async || no_store(json_ok(super::moderators::list()))),
        )
        .route("/api/chat/user", get(chat_user))
        .route("/api/moderation-log", get(moderation_log))
        .route("/api/kick/emotes", get(kick_emotes))
        .route("/api/kick/moderation", post(kick_moderation))
        .route(
            "/api/kick/rewards",
            get(kick_rewards_get)
                .post(kick_rewards_post)
                .patch(kick_rewards_patch)
                .delete(kick_rewards_delete),
        )
        .route("/api/twitch/oauth/start", get(|| oauth_start(TWITCH)))
        .route("/api/kick/oauth/start", get(|| oauth_start(KICK)))
        .route("/api/youtube/oauth/start", get(|| oauth_start(YOUTUBE)))
        .route(
            "/api/kick/oauth/callback",
            get(kick_oauth).delete(kick_oauth_delete),
        )
        .route("/api/open-url", post(open_url))
        .route("/api/platforms/check", post(platforms_check))
        .route("/api/platforms/reconnect", post(platforms_reconnect))
        .route("/api/programs", get(programs_list))
        .route("/api/programs/{id}", put(programs_put))
        .route("/api/programs/{id}/icon", get(programs_icon))
        .route(
            "/api/programs/{id}/opens/{other}",
            put(programs_link).delete(programs_unlink),
        )
        .route("/api/redemptions", post(redemption))
        .route("/api/rewards", get(rewards))
        .route("/api/settings", get(settings_list).put(settings_put))
        .route("/api/storage", get(storage_export).post(storage_import))
        .route(
            "/api/stream-info",
            get(stream_info_get).put(stream_info_put),
        )
        .route("/api/stream-info/categories", get(stream_categories))
        .route("/api/streamelements/connect", post(se_connect))
        .route("/api/streamelements/disconnect", delete(se_disconnect))
        .route("/api/streamelements/test", post(se_test))
        .route(
            "/api/streamelements/widget-moderation",
            post(widget_moderation).delete(widget_moderation_delete),
        )
        .route("/api/timers", get(timers_state))
        // Also GET: the actions that open a website in the Stream Deck, without more
        .route(
            "/api/timers/{id}/{action}",
            get(timers_action).post(timers_action),
        )
        .route("/api/tts", post(tts))
        .route("/api/tts/status", get(tts_status))
        .route("/api/tts/service", get(tts_service))
        .route("/api/tts/voices", get(tts_voices))
        .route("/api/twitch/emotes", get(twitch_emotes))
        .route("/api/twitch/moderation", post(twitch_moderation))
        .route(
            "/api/twitch/oauth/callback",
            get(twitch_oauth).delete(twitch_oauth_delete),
        )
        .route(
            "/api/twitch/unban-requests",
            get(unban_requests_get).put(unban_requests_put),
        )
        .route(
            "/api/twitch/chatters",
            get(async || match twitch::chatters().await {
                Ok(chatters) => no_store(json_ok(chatters)),
                Err(e) => twitch_error("[Twitch Chatters API]", e),
            }),
        )
        .route(
            "/api/viewers",
            get(async || no_store(json_ok(super::viewers::count().await))),
        )
        .route(
            "/api/twitch/blocked-terms",
            get(blocked_terms_get)
                .post(blocked_terms_post)
                .delete(blocked_terms_delete),
        )
        .route(
            "/api/twitch/polls",
            get(polls_get).post(polls_post).patch(polls_patch),
        )
        .route(
            "/api/twitch/chat-modes",
            get(chat_modes_get).put(chat_modes_put),
        )
        .route(
            "/api/twitch/pin",
            get(pin_get).put(pin_put).post(pin_post).delete(pin_delete),
        )
        .route("/api/controls", get(controls_list))
        .route("/api/controls/{id}", get(controls_get))
        // Also GET: for what only opens a URL
        .route(
            "/api/controls/{id}/{action}",
            get(controls_run).post(controls_run),
        )
        .route("/api/error-reports", get(error_reports))
        .route("/api/update", post(update_start))
        .route("/api/update/current", get(update_current))
        .route("/api/update/install", post(update_install))
        .route("/api/update/status", get(update_status))
        .route("/api/update/version", get(update_version))
        .route("/api/youtube/moderation", post(youtube_moderation))
        .route(
            "/api/youtube/oauth/callback",
            get(youtube_oauth).delete(youtube_oauth_delete),
        );
    for (overlay, path) in OVERLAY_ROUTES {
        router = router.route(
            path,
            get(move || async move { json_ok(overlay_read(overlay)) })
                .put(move |body: Bytes| overlay_put(overlay, body)),
        );
    }
    let not_found = || async { reply(StatusCode::NOT_FOUND, json!({ "error": "Not found" })) };
    router
        .route("/api", any(not_found))
        .route("/api/{*rest}", any(not_found))
        // The uploads of assets and backups
        .layer(DefaultBodyLimit::max(1024 * 1024 * 1024))
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

fn reply(status: StatusCode, body: Value) -> Response {
    (status, axum::Json(body)).into_response()
}

fn json_ok(body: Value) -> Response {
    reply(StatusCode::OK, body)
}

fn status_code(code: u16) -> StatusCode {
    StatusCode::from_u16(code).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR)
}

fn no_store(mut response: Response) -> Response {
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    response
}

/// The body as JSON (None if it isn't).
fn body_json(body: &Bytes) -> Option<Value> {
    serde_json::from_slice(body).ok()
}

fn text<'a>(body: &'a Value, key: &str) -> Option<&'a str> {
    body.get(key).and_then(Value::as_str)
}

/// `value?.trim()` is not empty.
fn filled(value: Option<&str>) -> Option<&str> {
    value.filter(|v| !v.trim().is_empty())
}

fn bad_request(message: &str) -> Response {
    reply(
        StatusCode::BAD_REQUEST,
        json!({ "success": false, "error": message }),
    )
}

// ── Overlays (server/http/createSettingsRoute.ts) ──────────────────────────────────────────────────────────────────

const OVERLAYS: &str = include_str!("generated/overlays.json");

const OVERLAY_ROUTES: [(&str, &str); 14] = [
    ("chat", "/api/chat/settings"),
    ("wa-chat", "/api/wa-chat/settings"),
    ("lineal-chat", "/api/lineal-chat/settings"),
    ("multi-chat", "/api/multi-chat/settings"),
    ("vertical-chat", "/api/vertical-chat/settings"),
    ("event", "/api/event"),
    ("timers", "/api/timers/settings"),
    (tts::OVERLAY, "/api/tts/settings"),
    ("social-media", "/api/social-media"),
    ("polls", "/api/polls/settings"),
    ("predictions", "/api/predictions/settings"),
    ("starting-soon", "/api/starting-soon"),
    ("ending", "/api/ending"),
    ("be-right-back", "/api/be-right-back"),
];

fn overlay(id: &str) -> (String, Value) {
    static ALL: std::sync::LazyLock<Value> = std::sync::LazyLock::new(|| {
        serde_json::from_str(OVERLAYS).expect("generated/overlays.json")
    });
    let overlay = &ALL[id];
    let mut defaults = overlay["defaults"].clone();
    if id == "event" {
        // The only defaults with text: in the language of the app
        defaults["title"] = json!(tr!("app.event.defaultTitle"));
        defaults["subtitle"] = json!(tr!("app.event.defaultSubtitle"));
    }
    (
        overlay["settingsKey"]
            .as_str()
            .unwrap_or_default()
            .to_string(),
        defaults,
    )
}

/// A primitive of the stored settings to the type of its default (number, string, boolean); objects merged, arrays
/// replaced.
fn coerce(base: &Value, value: &Value) -> Value {
    match base {
        Value::Number(_) => js::number(value)
            .filter(|n| n.is_finite())
            .map(js::json_number)
            .unwrap_or_else(|| base.clone()),
        Value::String(_) => json!(js::string(value)),
        Value::Bool(_) => json!(truthy(value)),
        Value::Object(_) => merge_settings(base, value),
        Value::Array(_) => {
            if value.is_array() {
                value.clone()
            } else {
                base.clone()
            }
        }
        Value::Null => value.clone(),
    }
}

fn truthy(value: &Value) -> bool {
    match value {
        Value::Null => false,
        Value::Bool(b) => *b,
        Value::Number(n) => n.as_f64().is_some_and(|n| n != 0.0 && !n.is_nan()),
        Value::String(s) => !s.is_empty(),
        _ => true,
    }
}

/// Deep merge of `source` over `target`: the values of `target` say the type; unknown keys are kept.
pub fn merge_settings(target: &Value, source: &Value) -> Value {
    let (Some(target_fields), Some(source_fields)) = (target.as_object(), source.as_object())
    else {
        return target.clone();
    };
    let mut result = target_fields.clone();
    for (key, value) in source_fields {
        let merged = match target_fields.get(key) {
            Some(base) => coerce(base, value),
            None => value.clone(),
        };
        result.insert(key.clone(), merged);
    }
    Value::Object(result)
}

/// Migrates the values of old versions of the social media overlay.
fn normalize_social_media(mut settings: Value) -> Value {
    if settings.get("width") == Some(&json!(1000)) {
        settings["width"] = json!(500);
    }
    for (key, legacy, size) in [("titleStyle", 16, 30), ("subtitleStyle", 14, 28)] {
        if let Some(style) = settings.get_mut(key).and_then(Value::as_object_mut) {
            if style.get("fontId") == Some(&json!("default")) {
                style.insert("fontId".into(), json!(""));
            }
            if style.get("fontSize") == Some(&json!(legacy)) {
                style.insert("fontSize".into(), json!(size));
            }
        }
    }
    if let Some(icon) = settings.get_mut("iconStyle").and_then(Value::as_object_mut)
        && icon.get("size") == Some(&json!(24))
    {
        icon.insert("size".into(), json!(64));
    }
    settings
}

pub fn overlay_read(id: &str) -> Value {
    let (key, defaults) = overlay(id);
    let Some(stored) =
        settings::get_non_empty(&key).and_then(|v| serde_json::from_str::<Value>(&v).ok())
    else {
        return defaults;
    };
    let merged = merge_settings(&defaults, &stored);
    if id == "social-media" {
        normalize_social_media(merged)
    } else {
        merged
    }
}

async fn overlay_put(id: &'static str, body: Bytes) -> Response {
    let Some(body) = body_json(&body) else {
        return reply(
            StatusCode::INTERNAL_SERVER_ERROR,
            json!({ "error": "Internal server error" }),
        );
    };
    json_ok(json!({ "ok": true, "settings": overlay_save(id, &body) }))
}

/// Saves the settings given of an overlay, over the ones it has: how they are left.
pub fn overlay_save(id: &str, changes: &Value) -> Value {
    let (key, _) = overlay(id);
    let merged = merge_settings(&overlay_read(id), changes);
    settings::set_logged(&key, &merged.to_string());
    if id == "timers" {
        timers::settings_changed();
    }
    if id == tts::OVERLAY {
        tts::changed();
    }
    super::controls::changed();
    merged
}

// ── Controls (controls.rs) ───────────────────────────────────────────────────────────────────────────────────────────

/// A page of another site can't press them with an image or a link.
fn from_another_site(headers: &HeaderMap) -> bool {
    headers
        .get("sec-fetch-site")
        .is_some_and(|site| site == "cross-site")
}

async fn controls_list() -> Response {
    no_store(json_ok(super::controls::state()))
}

async fn controls_get(Path(id): Path<String>) -> Response {
    match super::controls::get(&id) {
        Some(control) => no_store(json_ok(control)),
        None => reply(
            StatusCode::NOT_FOUND,
            json!({ "error": tr!("app.controls.notFound") }),
        ),
    }
}

async fn controls_run(
    Path((id, action)): Path<(String, String)>,
    Query(params): Params,
    headers: HeaderMap,
) -> Response {
    if from_another_site(&headers) {
        return bad_request(tr!("app.controls.invalidAction"));
    }
    let time = params.get("time").map(String::as_str);
    match super::controls::run(&id, &action, time).await {
        Ok(control) => no_store(json_ok(control)),
        Err(e) => {
            let status = e.downcast_ref::<UserError>().map_or(500, |e| e.status);
            reply(status_code(status), json!({ "error": e.to_string() }))
        }
    }
}

// ── Timers ───────────────────────────────────────────────────────────────────────────────────────────────────────────

async fn timers_state() -> Response {
    no_store(json_ok(timers::state()))
}

/// The buttons of the panel, the Stream Deck...: /api/timers/<id>/add?time=5m.
async fn timers_action(
    Path((id, action)): Path<(String, String)>,
    Query(params): Params,
    headers: HeaderMap,
) -> Response {
    if from_another_site(&headers) {
        return bad_request(tr!("app.desktop.timers.invalidAction"));
    }
    match timers::action(&id, &action, params.get("time").map(String::as_str)) {
        Ok(state) => no_store(json_ok(state)),
        Err(e) => {
            let status = e.downcast_ref::<UserError>().map_or(500, |e| e.status);
            reply(status_code(status), json!({ "error": e.to_string() }))
        }
    }
}

// ── Alerts ───────────────────────────────────────────────────────────────────────────────────────────────────────────

const FEED_TYPES: [&str; 10] = [
    "follow",
    "subscribe",
    "raid",
    "tip",
    "cheer",
    "subscribe-gifted",
    "subscribe-prime",
    "redemption",
    "kicks",
    "none",
];

fn positive(value: Option<&String>, fallback: i64) -> i64 {
    let number = value
        .map(|v| js::number_from_str(v).unwrap_or(f64::NAN))
        .unwrap_or(0.0);
    if number.is_finite() && number >= 1.0 {
        number.floor() as i64
    } else {
        fallback
    }
}

/// A comma separated list of the known values. Without the parameter there's no filter; empty, nothing passes.
fn list(value: Option<&String>, allowed: &[&str]) -> Option<Vec<String>> {
    value.map(|v| {
        v.split(',')
            .filter(|item| allowed.contains(item))
            .map(String::from)
            .collect()
    })
}

async fn activity_feed(Query(params): Params) -> Response {
    let filters = alerts::repository::FeedFilters {
        platforms: list(params.get("platform"), &PLATFORMS),
        types: list(params.get("type"), &FEED_TYPES),
        search: params
            .get("q")
            .map(|q| q.chars().take(100).collect::<String>())
            .filter(|q| !q.is_empty()),
    };
    let page_size = positive(params.get("pageSize"), 25).min(100);
    let total = alerts::repository::feed_count(&filters);
    let total_pages = ((total + page_size - 1) / page_size).max(1);
    let page = positive(params.get("page"), 1).min(total_pages);
    let items: Vec<Value> = alerts::repository::feed(&filters, page, page_size)
        .iter()
        .map(alerts::Alert::to_json)
        .collect();
    json_ok(json!({
        "items": items,
        "typeCounts": alerts::repository::feed_type_counts(&filters),
        "page": page,
        "pageSize": page_size,
        "total": total,
        "totalPages": total_pages,
    }))
}

async fn alerts_list(Query(params): Params) -> Response {
    const PAGE_SIZE: i64 = 20;
    let requested = params
        .get("page")
        .map(|p| js::number_from_str(p).unwrap_or(f64::NAN))
        .unwrap_or(1.0);
    let page = if requested.is_finite() {
        (requested.floor() as i64).max(1)
    } else {
        1
    };
    let total = alerts::repository::history_count();
    let total_pages = ((total + PAGE_SIZE - 1) / PAGE_SIZE).max(1);
    let current = page.min(total_pages);
    let to_json =
        |list: Vec<alerts::Alert>| list.iter().map(alerts::Alert::to_json).collect::<Vec<_>>();
    json_ok(json!({
        "playing": alerts::repository::playing().map(|a| a.to_json()),
        "pending": to_json(alerts::repository::pending()),
        "history": {
            "items": to_json(alerts::repository::history(current, PAGE_SIZE)),
            "page": current,
            "pageSize": PAGE_SIZE,
            "total": total,
            "totalPages": total_pages,
        },
    }))
}

async fn scheduler() -> Response {
    json_ok(json!({ "paused": alerts::SCHEDULER.is_paused() }))
}

async fn alert_cancel(Path(id): Path<String>) -> Response {
    if alerts::cancel(&id) {
        json_ok(json!({ "ok": true }))
    } else {
        reply(
            StatusCode::NOT_FOUND,
            json!({ "ok": false, "error": tr!("app.desktop.api.theAlertDoesntExistOrIsNo") }),
        )
    }
}

async fn alert_replay(Path(id): Path<String>) -> Response {
    if alerts::replay(&id).is_some() {
        json_ok(json!({ "ok": true }))
    } else {
        reply(
            StatusCode::NOT_FOUND,
            json!({ "ok": false, "error": tr!("app.desktop.api.alertNotFound") }),
        )
    }
}

// ── Pages ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/// The open pages tell they are open (and when they close, with sendBeacon: the body comes as text/plain).
async fn presence_post(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let valid = text(&body, "id").filter(|id| {
        (8..=64).contains(&id.len())
            && id
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
    });
    let Some(id) = valid else {
        return no_store(reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.invalidPage") }),
        ));
    };
    pages::update(id, body.get("closed") == Some(&Value::Bool(true)));
    no_store(json_ok(json!({ "ok": true })))
}

async fn presence_get() -> Response {
    no_store(json_ok(json!({ "openPages": pages::count() })))
}

// ── Assets ───────────────────────────────────────────────────────────────────────────────────────────────────────────

const ASSET_TYPES: [&str; 3] = ["image", "audio", "video"];

fn asset_json(row: &rusqlite::Row) -> rusqlite::Result<Value> {
    let kind: String = row.get("type")?;
    let path: String = row.get("path")?;
    Ok(json!({
        "id": row.get::<_, String>("id")?,
        "name": row.get::<_, String>("name")?,
        "type": kind,
        "mime": row.get::<_, String>("mime")?,
        "path": path,
        "size": row.get::<_, i64>("size")?,
        "created_at": row.get::<_, i64>("created_at")?,
        "url": format!("/api/assets/{kind}/{path}"),
    }))
}

fn asset(id: &str) -> Option<Value> {
    db::with(|db| {
        use rusqlite::OptionalExtension;
        db.prepare_cached("SELECT * FROM assets WHERE id=? LIMIT 1")?
            .query_row([id], asset_json)
            .optional()
    })
    .ok()
    .flatten()
}

async fn assets_list() -> Response {
    let assets = db::with(|db| {
        db.prepare_cached("SELECT * FROM assets ORDER BY name")?
            .query_map([], asset_json)?
            .collect::<rusqlite::Result<Vec<_>>>()
    });
    match assets {
        Ok(assets) => json_ok(json!(assets)),
        Err(e) => {
            tracing::error!("[Assets] {e}");
            reply(
                StatusCode::INTERNAL_SERVER_ERROR,
                json!({ "error": "Internal server error" }),
            )
        }
    }
}

async fn asset_file(Path((kind, file)): Path<(String, String)>) -> Response {
    if !ASSET_TYPES.contains(&kind.as_str()) {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": "Invalid asset type" }),
        );
    }
    // Only a file of the folder: never a path that leaves it
    let plain = std::path::Path::new(&file)
        .file_name()
        .is_some_and(|name| name == file.as_str());
    if !plain || file == "." || file == ".." || file.contains(['/', '\\']) {
        return reply(StatusCode::NOT_FOUND, json!({ "error": "Not found" }));
    }
    match tokio::fs::read(super::paths::assets().join(&kind).join(&file)).await {
        Ok(bytes) => {
            let mime = mime_guess::from_path(&file).first_or_octet_stream();
            ([(header::CONTENT_TYPE, mime.as_ref().to_string())], bytes).into_response()
        }
        Err(_) => reply(StatusCode::NOT_FOUND, json!({ "error": "Not found" })),
    }
}

async fn asset_delete(Path(id): Path<String>) -> Response {
    let Some(asset) = asset(&id) else {
        return reply(
            StatusCode::NOT_FOUND,
            json!({ "ok": false, "error": "Asset not found" }),
        );
    };
    let file = super::paths::assets()
        .join(asset["type"].as_str().unwrap_or_default())
        .join(asset["path"].as_str().unwrap_or_default());
    if let Err(e) = tokio::fs::remove_file(&file).await
        && e.kind() != std::io::ErrorKind::NotFound
    {
        tracing::error!("[Assets] No se pudo borrar {}: {e}", file.display());
        return reply(
            StatusCode::INTERNAL_SERVER_ERROR,
            json!({ "error": "Internal server error" }),
        );
    }
    let _ = db::with(|db| db.execute("DELETE FROM assets WHERE id=?", [&id]));
    json_ok(json!({ "ok": true }))
}

async fn asset_rename(Path(id): Path<String>, body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let Some(name) = text(&body, "name").filter(|n| !n.is_empty()) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "Missing name" }),
        );
    };
    let name = name.trim();
    if asset(&id).is_none() || name.is_empty() {
        return reply(
            StatusCode::NOT_FOUND,
            json!({ "ok": false, "error": "Asset not found" }),
        );
    }
    let _ = db::with(|db| db.execute("UPDATE assets SET name=? WHERE id=?", [name, &id]));
    json_ok(json!({ "ok": true }))
}

async fn asset_upload(mut form: Multipart) -> Response {
    let mut file: Option<(String, String, Bytes)> = None;
    let mut kind: Option<String> = None;
    while let Ok(Some(field)) = form.next_field().await {
        match field.name() {
            Some("file") => {
                let name = field.file_name().unwrap_or("blob").to_string();
                let mime = field.content_type().unwrap_or("").to_string();
                if let Ok(bytes) = field.bytes().await {
                    file = Some((name, mime, bytes));
                }
            }
            Some("type") => kind = field.text().await.ok(),
            _ => {}
        }
    }
    let (Some((name, mime, bytes)), Some(kind)) = (file, kind.filter(|k| !k.is_empty())) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": tr!("app.desktop.api.theFileOrTheTypeIsMissing") }),
        );
    };
    let result = async {
        // The type names the folder: only the known ones
        if !ASSET_TYPES.contains(&kind.as_str()) {
            anyhow::bail!(tr!("app.desktop.api.invalidFileType"));
        }
        let id = uuid::Uuid::new_v4().to_string();
        let extension = std::path::Path::new(&name)
            .extension()
            .map(|e| format!(".{}", e.to_string_lossy()))
            .unwrap_or_default();
        let filename = format!("{id}{extension}");
        let directory = super::paths::assets().join(&kind);
        tokio::fs::create_dir_all(&directory).await?;
        tokio::fs::write(directory.join(&filename), &bytes).await?;
        db::with(|db| {
            db.execute(
                "INSERT INTO assets(id, name, type, mime, path, size, created_at) VALUES(?,?,?,?,?,?,?)",
                rusqlite::params![id, name, kind, mime, filename, bytes.len() as i64, db::now_ms()],
            )
        })?;
        anyhow::Ok(id)
    }
    .await;
    match result {
        Ok(id) => json_ok(json!({ "ok": true, "id": id })),
        Err(e) => {
            tracing::error!("[Assets] Error subiendo archivo: {e:#}");
            reply(
                StatusCode::INTERNAL_SERVER_ERROR,
                json!({ "ok": false, "error": e.to_string() }),
            )
        }
    }
}

// ── The backend (changelog, version) ─────────────────────────────────────────────────────────────────────────────────

async fn backend_json(url: &str) -> Result<Value, Response> {
    let failure = |e: &dyn std::fmt::Display| {
        tracing::error!("Error obteniendo {url}: {e}");
        reply(
            StatusCode::INTERNAL_SERVER_ERROR,
            json!({ "error": e.to_string() }),
        )
    };
    let response = http()
        .get(url)
        .header("Cache-Control", "no-store")
        .timeout(Duration::from_secs(30))
        .send()
        .await
        .map_err(|e| failure(&e))?;
    let code = response.status().as_u16();
    if !response.status().is_success() {
        return Err(reply(
            status_code(code),
            json!({ "error": tr!("desktop.api.theBackendAnsweredWithHttp", code = code) }),
        ));
    }
    response.json::<Value>().await.map_err(|e| failure(&e))
}

async fn changelog() -> Response {
    changelog_of(format!("{BACKEND}/wavyn-app/changelog")).await
}

async fn changelog_version(Path(version): Path<String>) -> Response {
    if version.is_empty() {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": "missing_version" }),
        );
    }
    let version =
        percent_encoding::utf8_percent_encode(&version, percent_encoding::NON_ALPHANUMERIC);
    changelog_of(format!("{BACKEND}/wavyn-app/changelog/{version}")).await
}

async fn changelog_of(url: String) -> Response {
    match backend_json(&url).await {
        Ok(Value::Null) | Ok(Value::Bool(false)) => reply(
            StatusCode::BAD_GATEWAY,
            json!({ "error": tr!("desktop.api.theBackendDidntReturnAValidChangelog") }),
        ),
        Ok(data) => json_ok(data),
        Err(response) => response,
    }
}

async fn update_version() -> Response {
    match backend_json(&format!("{BACKEND}/wavyn-app/version")).await {
        Ok(data) => match data.get("version").filter(|v| truthy(v)) {
            Some(version) => json_ok(json!({ "version": version })),
            None => reply(
                StatusCode::BAD_GATEWAY,
                json!({ "error": tr!("desktop.api.theBackendDidntReturnAValidVersion") }),
            ),
        },
        Err(response) => response,
    }
}

// ── Updates ──────────────────────────────────────────────────────────────────────────────────────────────────────────

fn update_error(error: impl std::fmt::Display) -> Response {
    reply(
        StatusCode::INTERNAL_SERVER_ERROR,
        json!({ "status": "error", "progress": 0, "downloaded": 0, "total": 0, "error": error.to_string() }),
    )
}

async fn update_start(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let version = body.get("version").and_then(Value::as_str);
    json_ok(super::start_update(version))
}

async fn update_status() -> Response {
    json_ok(update::get())
}

async fn update_install(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let version = body.get("version").and_then(Value::as_str);
    match super::install_update(version) {
        Ok(installer) => json_ok(json!({ "installerPath": installer.to_string_lossy() })),
        Err(e) => {
            tracing::error!("Error instalando actualización: {e}");
            update_error(e)
        }
    }
}

/// The version running. While an update is installed the app is closed; when it opens again it answers the new one and
/// the open pages reload.
async fn update_current() -> Response {
    no_store(json_ok(json!({ "version": env!("WAVYN_VERSION") })))
}

// ── Chat ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

fn error_text(error: &anyhow::Error) -> String {
    error.to_string()
}

async fn chat_reply(body: Bytes) -> Response {
    let Some(body) = body_json(&body) else {
        return bad_request(tr!("app.desktop.api.theRequestBodyIsNotValidJson"));
    };
    let Some(reply_text) = filled(text(&body, "text")) else {
        return bad_request(tr!("app.desktop.api.theReplyCantBeEmpty"));
    };
    let Some(message_id) = filled(text(&body, "messageId")) else {
        return bad_request(tr!("desktop.api.theMessageIdentifierIsRequired"));
    };
    let result = match text(&body, "platform") {
        Some(TWITCH) => twitch::send_message(reply_text, Some(message_id))
            .await
            .map(|_| ()),
        Some(KICK) => kick::send_message(reply_text, Some(message_id)).await,
        Some(YOUTUBE) => {
            let message = match text(&body, "authorName").filter(|n| !n.is_empty()) {
                Some(author) => format!("@{author} {}", reply_text.trim()),
                None => reply_text.to_string(),
            };
            youtube::send_message(&message, text(&body, "liveChatId")).await
        }
        _ => return bad_request(tr!("app.desktop.api.thePlatformIsNotValid")),
    };
    match result {
        Ok(()) => json_ok(json!({ "success": true })),
        Err(e) => {
            tracing::error!("[Chat Reply API] Error: {e:#}");
            reply(
                StatusCode::INTERNAL_SERVER_ERROR,
                json!({ "success": false, "error": error_text(&e) }),
            )
        }
    }
}

/// A command of the box of the Multi Chat (/title, /slow 30, /ban...) in the chats given: { results: [{ platform,
/// success, message?, error?, link? }] }.
async fn chat_command(body: Bytes) -> Response {
    let Some(body) = body_json(&body) else {
        return bad_request(tr!("app.desktop.api.theRequestBodyIsNotValidJson"));
    };
    let Some(command) = body
        .get("command")
        .and_then(|command| serde_json::from_value::<commands::Command>(command.clone()).ok())
    else {
        return bad_request(tr!("desktop.api.theCommandIsNotValid"));
    };
    let platforms: Vec<&str> = body
        .get("platforms")
        .and_then(Value::as_array)
        .map(|list| list.iter().filter_map(Value::as_str).collect())
        .unwrap_or_default();
    match commands::run(&command, &platforms).await {
        Ok(results) => json_ok(json!({ "results": results })),
        Err(error) => bad_request(&error),
    }
}

async fn chat_send(body: Bytes) -> Response {
    let Some(body) = body_json(&body) else {
        return bad_request(tr!("app.desktop.api.theRequestBodyIsNotValidJson"));
    };
    // Without line breaks: the chat ignores or rejects them
    let message = text(&body, "text")
        .map(|t| {
            let mut out = String::new();
            let mut in_break = false;
            for c in t.chars() {
                if c == '\r' || c == '\n' {
                    if !in_break {
                        out.push(' ');
                    }
                    in_break = true;
                } else {
                    out.push(c);
                    in_break = false;
                }
            }
            out.trim().to_string()
        })
        .unwrap_or_default();
    if message.is_empty() {
        return bad_request(tr!("desktop.api.theMessageCantBeEmpty"));
    }
    let mut seen = HashSet::new();
    let platforms: Vec<&str> = body
        .get("platforms")
        .and_then(Value::as_array)
        .map(|list| {
            list.iter()
                .filter_map(Value::as_str)
                .filter(|p| matches!(*p, TWITCH | KICK) && seen.insert(*p))
                .collect()
        })
        .unwrap_or_default();
    if platforms.is_empty() {
        return bad_request(tr!("desktop.api.selectAtLeastOneChatTwitchOr"));
    }
    let sends = platforms.iter().map(|platform| {
        let message = message.clone();
        async move {
            match *platform {
                TWITCH => twitch::send_message(&message, None).await.map(|_| ()),
                _ => kick::send_message(&message, None).await,
            }
        }
    });
    let settled = futures_util::future::join_all(sends).await;
    let results: Vec<Value> = platforms
        .iter()
        .zip(settled)
        .map(|(platform, result)| match result {
            Ok(()) => json!({ "platform": platform, "success": true }),
            Err(e) => {
                tracing::error!("[Chat Send API] Error enviando a {platform}: {e:#}");
                json!({ "platform": platform, "success": false, "error": error_text(&e) })
            }
        })
        .collect();
    let any_sent = results.iter().any(|r| r["success"] == json!(true));
    let mut answer = json!({ "success": any_sent, "results": results });
    if !any_sent {
        answer["error"] = json!(
            results
                .iter()
                .map(|r| r["error"].as_str().unwrap_or_default())
                .collect::<Vec<_>>()
                .join(" ")
        );
    }
    reply(
        if any_sent {
            StatusCode::OK
        } else {
            StatusCode::INTERNAL_SERVER_ERROR
        },
        answer,
    )
}

// ── Moderation ───────────────────────────────────────────────────────────────────────────────────────────────────────

/// The error of the Twitch routes: without the account (or an expired token), 401 in one line of the log; the rest 500.
fn twitch_error(prefix: &str, error: anyhow::Error) -> Response {
    if let Some(user) = error.downcast_ref::<UserError>()
        && twitch::is_auth_error(&error)
    {
        tracing::warn!("{prefix} {}", user.message);
        return reply(
            status_code(user.status),
            json!({ "success": false, "error": user.message }),
        );
    }
    tracing::error!("{prefix} Error: {error:#}");
    reply(
        StatusCode::INTERNAL_SERVER_ERROR,
        json!({ "success": false, "error": error.to_string() }),
    )
}

fn integer(value: Option<&Value>) -> Option<f64> {
    value.and_then(Value::as_f64).filter(|n| n.fract() == 0.0)
}

/// The card of a user of the chat.
async fn chat_user(Query(params): Params) -> Response {
    let param = |key: &str| params.get(key).map(String::as_str).unwrap_or_default();
    let (platform, user_id) = (param("platform"), param("userId"));
    if !PLATFORMS.contains(&platform) || user_id.trim().is_empty() {
        return bad_request(tr!("desktop.api.theUserIsNotValid"));
    }
    no_store(json_ok(
        viewer::card(platform, user_id, param("username")).await,
    ))
}

/// A page of the history of moderation: ?platform=twitch&kind=sanctions|messages|modes&page=1&pageSize=25.
async fn moderation_log(Query(params): Params) -> Response {
    let param = |key: &str| params.get(key).map(String::as_str).unwrap_or_default();
    let number = |key: &str, default: i64| param(key).parse().unwrap_or(default);
    let platform = Some(param("platform")).filter(|p| PLATFORMS.contains(p));
    no_store(json_ok(viewer::log(
        platform,
        param("kind"),
        number("page", 1),
        number("pageSize", 25),
    )))
}

/// Saves a moderation action that has just been done, for the card of the user.
fn record_moderation(platform: &str, body: &Value) {
    let reason = text(body, "reason");
    let seconds =
        integer(body.get("duration")).map(|d| d as i64 * if platform == KICK { 60 } else { 1 });
    match (text(body, "action"), text(body, "userId")) {
        (Some("deleteMessage"), _) => {
            viewer::record_deleted(platform, text(body, "messageId").unwrap_or_default());
        }
        (Some("automod"), _) => {
            let held = body.get("heldMessage").unwrap_or(&Value::Null);
            let action = if text(body, "decision") == Some("ALLOW") {
                "automod_allow"
            } else {
                "automod_deny"
            };
            if let Some(user) = held.pointer("/user/id").and_then(Value::as_str) {
                let name = ["/user/displayName", "/user/username"]
                    .iter()
                    .find_map(|key| held.pointer(key).and_then(Value::as_str));
                viewer::record_automod(action, user, name, text(held, "message"));
            }
        }
        (Some(action), Some(user)) => {
            viewer::record_own(platform, action, user, seconds, reason);
        }
        _ => {}
    }
}

async fn twitch_moderation(body: Bytes) -> Response {
    let Some(body) = body_json(&body) else {
        return bad_request(tr!("app.desktop.api.theRequestBodyIsNotValidJson"));
    };
    let action = text(&body, "action");
    let message_id = filled(text(&body, "messageId"));
    let user_id = filled(text(&body, "userId"));
    let reason = text(&body, "reason");
    let result: anyhow::Result<()> = match action {
        Some("deleteMessage") => {
            let Some(id) = message_id else {
                return bad_request(tr!("desktop.api.theMessageIdentifierIsRequired"));
            };
            twitch::delete_message(id).await
        }
        Some("timeout") => {
            let Some(user) = user_id else {
                return bad_request(tr!("desktop.api.theUserIdentifierIsRequired"));
            };
            let Some(duration) =
                integer(body.get("duration")).filter(|d| (1.0..=1_209_600.0).contains(d))
            else {
                return bad_request(tr!("app.desktop.api.theDurationMustBeBetween1Second"));
            };
            twitch::timeout_user(user, duration, reason)
                .await
                .map(|_| ())
        }
        Some("ban") => {
            let Some(user) = user_id else {
                return bad_request(tr!("desktop.api.theUserIdentifierIsRequired"));
            };
            twitch::ban_user(user, reason).await.map(|_| ())
        }
        Some("warn") => {
            let Some(user) = user_id else {
                return bad_request(tr!("desktop.api.theUserIdentifierIsRequired"));
            };
            let Some(reason) = filled(reason) else {
                return bad_request(tr!("desktop.api.youMustEnterTheReasonForThe"));
            };
            twitch::warn_user(user, reason).await
        }
        Some("automod") => {
            let decision = text(&body, "decision").filter(|d| matches!(*d, "ALLOW" | "DENY"));
            let (Some(id), Some(decision)) = (message_id, decision) else {
                return bad_request(tr!(
                    "app.desktop.api.theAutomodMessageAndDecisionAreRequired"
                ));
            };
            let result = twitch::resolve_held_automod(id, decision).await;
            if result.is_ok()
                && decision == "ALLOW"
                && let Some(held) = body
                    .get("heldMessage")
                    .filter(|h| text(h, "id") == Some(id))
            {
                chat::publish(json!({
                    "id": held.get("id"),
                    "platform": TWITCH,
                    "user": held.get("user"),
                    "timestamp": held.get("heldAt"),
                    "fragments": [{ "type": "text", "text": held.get("message") }],
                }));
            }
            result
        }
        _ => return bad_request(tr!("app.desktop.api.theModerationActionIsNotValid")),
    };
    match result {
        Ok(()) => {
            record_moderation(TWITCH, &body);
            json_ok(json!({ "success": true, "action": action }))
        }
        Err(e) => twitch_error("[Twitch Moderation API]", e),
    }
}

async fn pin_get() -> Response {
    match twitch::pinned_message().await {
        Ok(pinned) => json_ok(json!({ "success": true, "pinned": pinned })),
        Err(e) => twitch_error("[Twitch Pin API]", e),
    }
}

fn duration_of(body: &Value) -> Option<f64> {
    body.get("durationSeconds")
        .filter(|d| !d.is_null())
        .map(|d| d.as_f64().unwrap_or(f64::NAN))
}

async fn pin_put(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let Some(id) = filled(text(&body, "messageId")) else {
        return bad_request(tr!("desktop.api.theMessageIdentifierIsRequired"));
    };
    match twitch::pin_message(id, duration_of(&body)).await {
        Ok(()) => json_ok(json!({ "success": true })),
        Err(e) => twitch_error("[Twitch Pin API]", e),
    }
}

async fn pin_post(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let Some(message) = filled(text(&body, "text")) else {
        return bad_request(tr!("desktop.api.theMessageCantBeEmpty"));
    };
    match twitch::send_pinned_message(message, duration_of(&body)).await {
        Ok(()) => json_ok(json!({ "success": true })),
        Err(e) => twitch_error("[Twitch Pin API]", e),
    }
}

async fn pin_delete(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let Some(id) = filled(text(&body, "messageId")) else {
        return bad_request(tr!("desktop.api.theMessageIdentifierIsRequired"));
    };
    match twitch::unpin_message(id).await {
        Ok(()) => json_ok(json!({ "success": true })),
        Err(e) => twitch_error("[Twitch Pin API]", e),
    }
}

async fn unban_requests_get() -> Response {
    match twitch::unban_requests().await {
        Ok(requests) => no_store(json_ok(requests)),
        Err(e) => twitch_error("[Twitch Unban Requests API]", e),
    }
}

/// `{ id, approve, resolution? }`: accepts or rejects an unban request.
async fn unban_requests_put(body: Bytes) -> Response {
    let Some(body) = body_json(&body) else {
        return bad_request(tr!("app.desktop.api.theRequestBodyIsNotValidJson"));
    };
    let Some(approve) = body.get("approve").and_then(Value::as_bool) else {
        return bad_request(tr!("desktop.api.specifyWhetherItIsAcceptedOrRejected"));
    };
    let id = text(&body, "id").unwrap_or_default();
    match twitch::resolve_unban_request(id, approve, text(&body, "resolution")).await {
        Ok(()) => json_ok(json!({ "success": true })),
        Err(e) => twitch_error("[Twitch Unban Requests API]", e),
    }
}

async fn twitch_emotes() -> Response {
    match twitch::emotes().await {
        Ok(emotes) => no_store(json_ok(emotes)),
        Err(e) => twitch_error("[Twitch Emotes API]", e),
    }
}

async fn kick_emotes() -> Response {
    let channel = js::string_or(streamelements::user(KICK).get("login"), "");
    if channel.is_empty() {
        return no_store(json_ok(json!({ "channel": [], "global": [] })));
    }
    match chat::kick_emotes(&channel).await {
        Ok(emotes) => no_store(json_ok(emotes)),
        Err(e) => {
            tracing::warn!("[Kick Emotes API] No se pudieron cargar los emotes: {e:#}");
            reply(
                StatusCode::BAD_GATEWAY,
                json!({ "success": false, "error": e.to_string() }),
            )
        }
    }
}

async fn blocked_terms_get() -> Response {
    match twitch::blocked_terms().await {
        Ok(terms) => no_store(json_ok(terms)),
        Err(e) => twitch_error("[Twitch Blocked Terms API]", e),
    }
}

async fn blocked_terms_post(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    match twitch::add_blocked_term(text(&body, "text").unwrap_or_default()).await {
        Ok(()) => json_ok(json!({ "success": true })),
        Err(e) => twitch_error("[Twitch Blocked Terms API]", e),
    }
}

async fn blocked_terms_delete(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    match twitch::remove_blocked_term(text(&body, "id").unwrap_or_default()).await {
        Ok(()) => json_ok(json!({ "success": true })),
        Err(e) => twitch_error("[Twitch Blocked Terms API]", e),
    }
}

async fn polls_get() -> Response {
    match twitch::polls().await {
        Ok(polls) => no_store(json_ok(polls)),
        Err(e) => twitch_error("[Twitch Polls API]", e),
    }
}

fn strings(body: &Value, key: &str) -> Vec<String> {
    body.get(key)
        .and_then(Value::as_array)
        .map(|list| {
            list.iter()
                .filter_map(Value::as_str)
                .map(String::from)
                .collect()
        })
        .unwrap_or_default()
}

/// Starts a poll (`kind: "poll"`) or a prediction (`kind: "prediction"`).
async fn polls_post(body: Bytes) -> Response {
    let Some(body) = body_json(&body) else {
        return bad_request(tr!("app.desktop.api.theRequestBodyIsNotValidJson"));
    };
    let title = text(&body, "title").unwrap_or_default();
    let result = match text(&body, "kind") {
        Some("poll") => {
            let duration = body.get("duration").and_then(Value::as_i64).unwrap_or(0);
            let points = body.get("points").and_then(Value::as_i64);
            twitch::create_poll(title, &strings(&body, "choices"), duration, points).await
        }
        Some("prediction") => {
            let window = body.get("window").and_then(Value::as_i64).unwrap_or(0);
            twitch::create_prediction(title, &strings(&body, "outcomes"), window).await
        }
        _ => return bad_request(tr!("desktop.api.specifyWhetherItIsAPollOr")),
    };
    match result {
        Ok(()) => json_ok(json!({ "success": true })),
        Err(e) => twitch_error("[Twitch Polls API]", e),
    }
}

/// Ends a poll or closes, resolves or cancels a prediction (`status`).
async fn polls_patch(body: Bytes) -> Response {
    let Some(body) = body_json(&body) else {
        return bad_request(tr!("app.desktop.api.theRequestBodyIsNotValidJson"));
    };
    let id = text(&body, "id").unwrap_or_default();
    let status = text(&body, "status").unwrap_or_default();
    let result = match text(&body, "kind") {
        Some("poll") => twitch::end_poll(id, status).await,
        Some("prediction") => twitch::update_prediction(id, status, text(&body, "winner")).await,
        _ => return bad_request(tr!("desktop.api.specifyWhetherItIsAPollOr")),
    };
    match result {
        Ok(()) => json_ok(json!({ "success": true })),
        Err(e) => twitch_error("[Twitch Polls API]", e),
    }
}

async fn chat_modes_get() -> Response {
    match twitch::chat_modes().await {
        Ok(modes) => no_store(json_ok(modes)),
        Err(e) => twitch_error("[Twitch Chat Modes API]", e),
    }
}

/// `{ shield: true }` turns the shield mode on or off; the rest, the modes of the chat that change.
async fn chat_modes_put(body: Bytes) -> Response {
    let Some(body) = body_json(&body).filter(Value::is_object) else {
        return bad_request(tr!("app.desktop.api.theRequestBodyIsNotValidJson"));
    };
    if let Some(active) = body.get("shield").and_then(Value::as_bool) {
        return match twitch::set_shield_mode(active).await {
            Ok(()) => {
                if !twitch::receives_shield_mode() {
                    viewer::record_own_mode(if active { "shield" } else { "shieldoff" }, None);
                }
                json_ok(json!({ "shield": active }))
            }
            Err(e) => twitch_error("[Twitch Chat Modes API]", e),
        };
    }
    let patch = match twitch::chat_modes_patch(&body) {
        Ok(patch) => patch,
        Err(e) => return bad_request(&e.to_string()),
    };
    match twitch::update_chat_modes(patch.clone()).await {
        Ok(modes) => {
            for (action, seconds) in twitch::mode_actions(&patch) {
                viewer::record_own_mode(action, seconds);
            }
            json_ok(json!({ "modes": modes }))
        }
        Err(e) => twitch_error("[Twitch Chat Modes API]", e),
    }
}

// ── The information of the stream ────────────────────────────────────────────────────────────────────────────────────

/// Whether the account of the platform is connected in Wavyn.
async fn has_account(platform: &str) -> bool {
    oauth::access_token(platform)
        .await
        .is_ok_and(|token| token.is_some())
}

/// The information of a platform: with `link`, its page to change what Wavyn can't; with `error`, why it isn't known.
fn stream_platform(link: &str, connected: bool, info: anyhow::Result<Value>) -> Value {
    let mut result = json!({ "connected": connected, "link": link });
    if connected {
        match info {
            Ok(Value::Object(fields)) => {
                for (key, value) in fields {
                    result[key] = value;
                }
            }
            Ok(_) => {}
            Err(e) => {
                tracing::warn!("[Stream Info] {e:#}");
                result["error"] = json!(e.to_string());
            }
        }
    }
    result
}

async fn stream_info_get() -> Response {
    let (twitch_on, kick_on, youtube_on) =
        tokio::join!(has_account(TWITCH), has_account(KICK), has_account(YOUTUBE));
    let skip = || async { Ok(Value::Null) };
    let (twitch_info, kick_info, youtube_info) = tokio::join!(
        async {
            if twitch_on {
                twitch::stream_info().await
            } else {
                skip().await
            }
        },
        async {
            if kick_on {
                kick::stream_info().await
            } else {
                skip().await
            }
        },
        async {
            if youtube_on {
                youtube::stream_info().await
            } else {
                skip().await
            }
        },
    );
    no_store(json_ok(json!({
        "twitch": stream_platform(twitch::STREAM_MANAGER_URL, twitch_on, twitch_info),
        "kick": stream_platform(kick::DASHBOARD_URL, kick_on, kick_info),
        "youtube": stream_platform(youtube::STUDIO_URL, youtube_on, youtube_info),
    })))
}

/// What a PUT of the information of the stream asks.
#[derive(Debug, PartialEq)]
struct StreamChange<'a> {
    title: Option<&'a str>,
    /// Where the title changes.
    platforms: Vec<&'a str>,
    twitch_category: Option<&'a str>,
    kick_category: Option<&'a str>,
    twitch_tags: Option<Vec<String>>,
    kick_tags: Option<Vec<String>>,
}

/// The tags of a platform, checked: at most 10, of at most 25 characters, without repeating; in Twitch, only letters and
/// numbers. None if they don't change.
fn stream_tags(body: &Value, platform: &str) -> Result<Option<Vec<String>>, String> {
    let Some(list) = body
        .pointer(&format!("/tags/{platform}"))
        .and_then(Value::as_array)
    else {
        return Ok(None);
    };
    let mut tags: Vec<String> = Vec::new();
    for tag in list.iter().filter_map(Value::as_str) {
        let tag = tag.trim().trim_start_matches('#');
        if tag.is_empty() || tags.iter().any(|t| t.eq_ignore_ascii_case(tag)) {
            continue;
        }
        if tag.chars().count() > 25 {
            return Err(tr!("desktop.api.theTagIsLongerThan25Characters", tag = tag));
        }
        if platform == TWITCH && !tag.chars().all(char::is_alphanumeric) {
            return Err(tr!(
                "desktop.api.twitchTagsCanOnlyContainLettersAnd",
                tag = tag
            ));
        }
        tags.push(tag.to_string());
    }
    if tags.len() > 10 {
        return Err(tr!("desktop.api.10TagsAtMost").into());
    }
    Ok(Some(tags))
}

/// The title (checked against the limit of each platform) and the categories of Twitch and Kick.
fn stream_change(body: &Value) -> Result<StreamChange<'_>, String> {
    let title = text(body, "title").map(str::trim).filter(|t| !t.is_empty());
    let platforms: Vec<&str> = body
        .get("platforms")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(Value::as_str)
        .filter(|p| PLATFORMS.contains(p))
        .collect();
    let category = |platform: &str| {
        body.pointer(&format!("/categories/{platform}"))
            .and_then(Value::as_str)
            .filter(|c| !c.is_empty())
    };
    let (twitch_category, kick_category) = (category(TWITCH), category(KICK));
    let (twitch_tags, kick_tags) = (stream_tags(body, TWITCH)?, stream_tags(body, KICK)?);
    if title.is_some() && platforms.is_empty() {
        return Err(tr!("app.desktop.api.chooseThePlatformsWhereYouWantTo").into());
    }
    if title.is_none()
        && twitch_category.is_none()
        && kick_category.is_none()
        && twitch_tags.is_none()
        && kick_tags.is_none()
    {
        return Err(tr!("desktop.api.thereIsNothingToChange").into());
    }
    if let Some(title) = title {
        let length = title.chars().count();
        for (platform, max) in [(TWITCH, twitch::MAX_TITLE), (YOUTUBE, youtube::MAX_TITLE)] {
            if platforms.contains(&platform) && length > max {
                return Err(tr!(
                    "app.desktop.api.theTitleCantBeLongerThanCharacters",
                    platform = if platform == TWITCH {
                        "Twitch"
                    } else {
                        "YouTube"
                    },
                    max = max
                ));
            }
        }
    }
    Ok(StreamChange {
        title,
        platforms,
        twitch_category,
        kick_category,
        twitch_tags,
        kick_tags,
    })
}

/// Changes the title in the platforms given and the categories: what each one answered (`true`, or its error).
async fn stream_info_put(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let StreamChange {
        title,
        platforms,
        twitch_category,
        kick_category,
        twitch_tags,
        kick_tags,
    } = match stream_change(&body) {
        Ok(change) => change,
        Err(message) => return bad_request(&message),
    };
    let title_for = |platform: &str| title.filter(|_| platforms.contains(&platform));
    let (twitch_title, kick_title, youtube_title) =
        (title_for(TWITCH), title_for(KICK), title_for(YOUTUBE));
    let (twitch_result, kick_result, youtube_result) = tokio::join!(
        async {
            if twitch_title.is_some() || twitch_category.is_some() || twitch_tags.is_some() {
                Some(
                    twitch::update_stream_info(
                        twitch_title,
                        twitch_category,
                        twitch_tags.as_deref(),
                    )
                    .await,
                )
            } else {
                None
            }
        },
        async {
            if kick_title.is_some() || kick_category.is_some() || kick_tags.is_some() {
                Some(
                    kick::update_stream_info(kick_title, kick_category, kick_tags.as_deref()).await,
                )
            } else {
                None
            }
        },
        async {
            match youtube_title {
                Some(title) => Some(youtube::update_title(title).await),
                None => None,
            }
        },
    );
    let mut results = serde_json::Map::new();
    for (platform, result) in [
        (TWITCH, twitch_result),
        (KICK, kick_result),
        (YOUTUBE, youtube_result),
    ] {
        if let Some(result) = result {
            results.insert(
                platform.into(),
                match result {
                    Ok(()) => json!(true),
                    Err(e) => {
                        tracing::warn!("[Stream Info] {platform}: {e:#}");
                        json!({ "error": e.to_string() })
                    }
                },
            );
        }
    }
    json_ok(json!({ "results": results }))
}

/// The categories of Twitch or Kick with that text in their name: ?platform=twitch&q=just
async fn stream_categories(Query(params): Params) -> Response {
    let param = |key: &str| params.get(key).map(String::as_str).unwrap_or_default();
    let text = param("q").trim();
    if text.is_empty() {
        return json_ok(json!([]));
    }
    let result = match param("platform") {
        TWITCH => twitch::search_categories(text).await,
        KICK => kick::search_categories(text).await,
        _ => return bad_request(tr!("app.desktop.api.onlyTwitchAndKickCategoriesCanBe")),
    };
    match result {
        Ok(categories) => no_store(json_ok(json!(categories))),
        Err(e) => twitch_error("[Stream Info]", e),
    }
}

fn kick_rewards_result(result: anyhow::Result<()>) -> Response {
    match result {
        Ok(()) => json_ok(json!({ "success": true })),
        Err(e) => {
            tracing::warn!("[Kick Rewards API] {e:#}");
            reply(
                StatusCode::BAD_GATEWAY,
                json!({ "success": false, "error": e.to_string() }),
            )
        }
    }
}

async fn kick_rewards_get() -> Response {
    match kick::rewards().await {
        Ok(rewards) => no_store(json_ok(rewards)),
        Err(e) => kick_rewards_result(Err(e)),
    }
}

async fn kick_rewards_post(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    match kick::reward_fields(&body, true) {
        Ok(fields) => kick_rewards_result(kick::create_reward(fields).await),
        Err(message) => bad_request(&message),
    }
}

/// `{ id, ...fields }`: changes a reward (also pausing or turning it off).
async fn kick_rewards_patch(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let id = text(&body, "id").unwrap_or_default().to_string();
    match kick::reward_fields(&body, false) {
        Ok(fields) => kick_rewards_result(kick::update_reward(&id, fields).await),
        Err(message) => bad_request(&message),
    }
}

async fn kick_rewards_delete(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    kick_rewards_result(kick::delete_reward(text(&body, "id").unwrap_or_default()).await)
}

async fn kick_moderation(body: Bytes) -> Response {
    let Some(body) = body_json(&body).filter(|b| !b.is_null()) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "success": false, "error": "Invalid JSON." }),
        );
    };
    let action = text(&body, "action");
    let user = filled(text(&body, "userId"));
    let reason = text(&body, "reason");
    let duration = integer(body.get("duration")).filter(|d| *d > 0.0);
    let result = match (action, filled(text(&body, "messageId")), user, duration) {
        (Some("deleteMessage"), Some(id), _, _) => kick::delete_message(id).await,
        (Some("ban"), _, Some(user), _) => kick::suspend_user(user, None, reason).await,
        (Some("timeout"), _, Some(user), Some(duration)) => {
            kick::suspend_user(user, Some(duration), reason).await
        }
        _ => {
            return reply(
                StatusCode::BAD_REQUEST,
                json!({ "success": false, "error": "Invalid moderation action." }),
            );
        }
    };
    match result {
        Ok(()) => {
            record_moderation(KICK, &body);
            json_ok(json!({ "success": true, "action": action }))
        }
        Err(e) => reply(
            StatusCode::INTERNAL_SERVER_ERROR,
            json!({ "success": false, "error": e.to_string() }),
        ),
    }
}

async fn youtube_moderation(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let id = filled(text(&body, "messageId"));
    let (Some("deleteMessage"), Some(id)) = (text(&body, "action"), id) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "success": false, "error": tr!("app.desktop.api.theActionOrTheMessageIdentifierIs") }),
        );
    };
    match youtube::delete_message(id).await {
        Ok(()) => json_ok(json!({ "success": true, "action": "deleteMessage" })),
        Err(e) => {
            tracing::error!("[YouTube Moderation API] Error: {e:#}");
            reply(
                StatusCode::BAD_GATEWAY,
                json!({ "success": false, "error": e.to_string() }),
            )
        }
    }
}

async fn rewards(Query(params): Params) -> Response {
    let platform = params.get("platform").map(String::as_str);
    let result = match platform {
        Some(TWITCH) => twitch::list_rewards().await,
        Some(KICK) => kick::list_rewards().await,
        _ => {
            return reply(
                StatusCode::BAD_REQUEST,
                json!({ "error": tr!("app.desktop.api.invalidPlatform") }),
            );
        }
    };
    match result {
        Ok(rewards) => json_ok(json!({ "rewards": rewards })),
        // A Twitch channel without points: not an error, there are no rewards
        Err(e) if platform == Some(TWITCH) && twitch::is_not_affiliate_error(&e) => {
            json_ok(json!({ "rewards": [], "unavailable": twitch::not_affiliate_message() }))
        }
        Err(e) => reply(StatusCode::BAD_GATEWAY, json!({ "error": e.to_string() })),
    }
}

async fn redemption(body: Bytes) -> Response {
    let Some(body) = body_json(&body) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.theRequestBodyIsNotValidJson") }),
        );
    };
    let platform = text(&body, "platform").filter(|p| matches!(*p, TWITCH | KICK));
    let id = filled(text(&body, "id"));
    let (Some(platform), Some(id)) = (platform, id) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.invalidReward") }),
        );
    };
    let Some(action) = text(&body, "action").filter(|a| matches!(*a, "complete" | "reject")) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.invalidAction") }),
        );
    };
    match redemptions::resolve(platform, id, action).await {
        Ok(()) => json_ok(json!({ "success": true })),
        Err(e) => reply(
            StatusCode::INTERNAL_SERVER_ERROR,
            json!({ "error": e.to_string() }),
        ),
    }
}

// ── Platforms ────────────────────────────────────────────────────────────────────────────────────────────────────────

/// `{ platform? }` of the connection buttons of the dashboard (without a platform, all of them).
fn platform_of(body: &Bytes) -> Result<Option<String>, Response> {
    let body = body_json(body).unwrap_or_default();
    match body.get("platform") {
        None | Some(Value::Null) => Ok(None),
        Some(Value::String(p)) if is_platform(p) => Ok(Some(p.clone())),
        _ => Err(reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.invalidPlatform") }),
        )),
    }
}

async fn platforms_check(body: Bytes) -> Response {
    match platform_of(&body) {
        Ok(platform) => {
            super::platform_check(platform.as_deref()).await;
            json_ok(json!({ "success": true }))
        }
        Err(response) => response,
    }
}

async fn platforms_reconnect(body: Bytes) -> Response {
    match platform_of(&body) {
        Ok(platform) => {
            super::platform_reconnect(platform.as_deref()).await;
            json_ok(json!({ "success": true }))
        }
        Err(response) => response,
    }
}

// ── Settings ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/// Whether a setting is a credential: the page never reads them, so they don't leave the app.
fn is_secret(key: &str) -> bool {
    [".jwt", "_access_token", "_refresh_token"]
        .iter()
        .any(|suffix| key.ends_with(suffix))
}

async fn settings_list() -> Response {
    let mut list = settings::all();
    list.retain(|setting| !is_secret(&setting.key));
    json_ok(json!(list))
}

/// Whether the page can send its errors (lib/errorReports.ts of Wavyn-Core).
async fn error_reports() -> Response {
    no_store(json_ok(json!({ "sending": crate::errors::sending() })))
}

async fn settings_put(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let key = js::string_or(body.get("key"), "undefined");
    let value = js::string_or(body.get("value"), "null");
    if key == settings::LANGUAGE && !crate::i18n::change(&value) {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("desktop.api.thatLanguageIsNotAvailable") }),
        );
    }
    if let Err(e) = settings::set(&key, &value) {
        tracing::error!("[Settings] {e}");
        return reply(
            StatusCode::INTERNAL_SERVER_ERROR,
            json!({ "error": "Internal server error" }),
        );
    }
    if key == settings::LANGUAGE {
        settings::localize_defaults();
        super::ws::publish(super::msg::LANGUAGE_CHANGED, json!({ "language": value }));
        if let Some(host) = host() {
            host.language_changed();
        }
    }
    if key == crate::errors::SETTING {
        crate::errors::change(value == "true");
    }
    if key == settings::AUTO_START
        && let Some(host) = host()
    {
        host.apply_auto_start(value == "true");
    }
    json_ok(json!({ "ok": true }))
}

// ── Programs ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async fn programs_list() -> Response {
    match tokio::task::spawn_blocking(programs::list).await {
        Ok(list) => no_store(json_ok(json!(list))),
        Err(e) => reply(
            StatusCode::INTERNAL_SERVER_ERROR,
            json!({ "error": e.to_string() }),
        ),
    }
}

async fn programs_put(Path(id): Path<String>, body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let enabled = body.get("enabled").and_then(Value::as_bool);
    let mode = serde_json::from_value(body.get("mode").cloned().unwrap_or_default());
    let (Some(enabled), Ok(mode)) = (enabled, mode) else {
        return reply(StatusCode::BAD_REQUEST, json!({ "error": "enabled, mode" }));
    };
    save_program(move || programs::choose(&id, enabled, mode)).await
}

/// `other` opens when `id` does.
async fn programs_link(Path((id, other)): Path<(String, String)>, body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let Ok(mode) = serde_json::from_value(body.get("mode").cloned().unwrap_or_default()) else {
        return reply(StatusCode::BAD_REQUEST, json!({ "error": "mode" }));
    };
    save_program(move || programs::link(&id, &other, Some(mode))).await
}

async fn programs_unlink(Path((id, other)): Path<(String, String)>) -> Response {
    save_program(move || programs::link(&id, &other, None)).await
}

async fn save_program(save: impl FnOnce() -> anyhow::Result<()> + Send + 'static) -> Response {
    // Each one reads what is saved and writes it again: two at once would lose one
    static SAVING: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
    let _saving = SAVING.lock().await;
    match tokio::task::spawn_blocking(save).await {
        Ok(Ok(())) => json_ok(json!({ "ok": true })),
        Ok(Err(e)) => reply(StatusCode::BAD_REQUEST, json!({ "error": e.to_string() })),
        Err(e) => reply(
            StatusCode::INTERNAL_SERVER_ERROR,
            json!({ "error": e.to_string() }),
        ),
    }
}

async fn programs_icon(Path(id): Path<String>) -> Response {
    match tokio::task::spawn_blocking(move || programs::icon(&id)).await {
        Ok(Ok(png)) => (
            [
                (header::CONTENT_TYPE, "image/png"),
                (header::CACHE_CONTROL, "max-age=3600"),
            ],
            png,
        )
            .into_response(),
        _ => reply(StatusCode::NOT_FOUND, json!({ "error": "icon" })),
    }
}

// ── Storage ──────────────────────────────────────────────────────────────────────────────────────────────────────────

async fn storage_export() -> Response {
    match tokio::task::spawn_blocking(storage::export).await {
        Ok(Ok(zip)) => (
            [
                (header::CONTENT_TYPE, "application/zip".to_string()),
                (
                    header::CONTENT_DISPOSITION,
                    format!("attachment; filename=\"{}\"", storage::export_file_name()),
                ),
            ],
            zip,
        )
            .into_response(),
        other => {
            let detail = match other {
                Ok(Err(e)) => e.to_string(),
                Err(e) => e.to_string(),
                Ok(Ok(_)) => String::new(),
            };
            tracing::error!("[Storage] Error exportando almacenamiento: {detail}");
            reply(
                StatusCode::INTERNAL_SERVER_ERROR,
                json!({ "error": tr!("app.desktop.api.couldntExportTheStorage") }),
            )
        }
    }
}

async fn storage_import(mut form: Multipart) -> Response {
    let mut file: Option<(String, Bytes)> = None;
    while let Ok(Some(field)) = form.next_field().await {
        if field.name() == Some("file") && field.file_name().is_some() {
            let name = field.file_name().unwrap_or_default().to_string();
            if let Ok(bytes) = field.bytes().await {
                file = Some((name, bytes));
            }
        }
    }
    let Some((name, bytes)) = file else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.noFileWasReceived") }),
        );
    };
    if !name.to_lowercase().ends_with(".zip") {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.theFileMustBeAZip") }),
        );
    }
    match tokio::task::spawn_blocking(move || storage::import(&bytes)).await {
        Ok(Ok(())) => {
            // The language is the one of this computer, not the one of the copy
            settings::set_logged(settings::LANGUAGE, crate::i18n::language());
            settings::localize_defaults();
            settings::set_logged(
                crate::errors::SETTING,
                &crate::errors::allowed().to_string(),
            );
            json_ok(json!({
                "success": true,
                "message": tr!("app.desktop.api.theStorageHasBeenImportedSuccessfully"),
            }))
        }
        Ok(Err(e)) => reply(
            StatusCode::INTERNAL_SERVER_ERROR,
            json!({ "error": e.to_string() }),
        ),
        Err(e) => reply(
            StatusCode::INTERNAL_SERVER_ERROR,
            json!({ "error": e.to_string() }),
        ),
    }
}

// ── StreamElements ───────────────────────────────────────────────────────────────────────────────────────────────────

fn platform_field(body: &Value) -> Option<&str> {
    text(body, "platform").filter(|p| is_platform(p))
}

async fn se_test(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let Some(jwt) = text(&body, "jwt").filter(|j| !j.is_empty()) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.jwtRequired") }),
        );
    };
    let Some(platform) = platform_field(&body) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.invalidPlatform") }),
        );
    };
    match streamelements::test_connection(platform, jwt).await {
        Ok((_, channels)) => json_ok(json!({ "success": true, "channels": channels })),
        Err(e) => reply(StatusCode::BAD_REQUEST, json!({ "error": e.to_string() })),
    }
}

async fn se_connect(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let Some(jwt) = text(&body, "jwt").filter(|j| !j.is_empty()) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.jwtRequired") }),
        );
    };
    let Some(platform) = platform_field(&body) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.invalidPlatform") }),
        );
    };
    let Some(channel_id) = text(&body, "channelId").filter(|c| !c.is_empty()) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.channelRequired") }),
        );
    };
    let result = async {
        let (_, channels) = streamelements::test_connection(platform, jwt).await?;
        let channel = channels
            .iter()
            .find(|c| text(c, "_id") == Some(channel_id))
            .ok_or_else(|| {
                anyhow::anyhow!(tr!("app.desktop.api.theSelectedChannelDoesntBelongToThis"))
            })?;
        settings::set_logged(&settings::se_key(platform, "jwt"), jwt);
        streamelements::save_user(
            platform,
            &json!({
                "id": channel.get("_id"),
                "login": channel.get("username"),
                "displayName": channel.get("displayName"),
                "profileImageUrl": channel.get("avatar"),
            }),
        );
        settings::set_logged(&settings::se_key(platform, "channel"), channel_id);
        streamelements::reconnect(Some(platform), false);
        anyhow::Ok(())
    }
    .await;
    match result {
        Ok(()) => json_ok(json!({ "success": true })),
        Err(e) => reply(StatusCode::BAD_REQUEST, json!({ "error": e.to_string() })),
    }
}

async fn se_disconnect(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let Some(platform) = platform_field(&body) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.invalidPlatform") }),
        );
    };
    settings::remove(&settings::se_key(platform, "jwt"));
    streamelements::clear_user(platform);
    settings::remove(&settings::se_key(platform, "channel"));
    streamelements::disconnect(Some(platform));
    json_ok(json!({ "success": true }))
}

async fn widget_moderation(body: Bytes) -> Response {
    let Some(body) = body_json(&body) else {
        return reply(
            StatusCode::INTERNAL_SERVER_ERROR,
            json!({ "error": tr!("app.desktop.api.couldntSaveTheUrl") }),
        );
    };
    let Some(platform) = platform_field(&body) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.invalidPlatform") }),
        );
    };
    let url = text(&body, "url").map(str::trim).unwrap_or_default();
    if !url.is_empty() && !url.starts_with("https://") {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.theUrlMustUseHttps") }),
        );
    }
    let key = settings::se_key(platform, "widget_moderation_url");
    if url.is_empty() {
        settings::remove(&key);
    } else {
        settings::set_logged(&key, url);
    }
    json_ok(
        json!({ "success": true, "platform": platform, "url": if url.is_empty() { None } else { Some(url) } }),
    )
}

async fn widget_moderation_delete(body: Bytes) -> Response {
    let Some(body) = body_json(&body) else {
        return reply(
            StatusCode::INTERNAL_SERVER_ERROR,
            json!({ "error": tr!("app.desktop.api.couldntDeleteTheWidgetUrl") }),
        );
    };
    let Some(platform) = platform_field(&body) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.invalidPlatform") }),
        );
    };
    settings::remove(&settings::se_key(platform, "widget_moderation_url"));
    json_ok(json!({ "success": true }))
}

// ── OAuth of the accounts (server/http/createWidgetOAuthCallback.ts) ───────────────────────────────────────────────

fn html(page: String) -> Response {
    ([(header::CONTENT_TYPE, "text/html; charset=utf-8")], page).into_response()
}

const PAGE_STYLE: &str = "body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #111; color: #fff; font-family: Arial, sans-serif; text-align: center; }";

fn success_page(label: &str) -> Response {
    let language = crate::i18n::language();
    let title = tr!("app.desktop.login.connected", platform = label);
    let message = tr!("app.desktop.login.connectedMessage", platform = label);
    let closes = tr!("app.desktop.login.closes");
    html(format!(
        r#"<!DOCTYPE html>
<html lang="{language}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{title}</title>
    <style>
        {PAGE_STYLE}
        .container {{ padding: 32px; }}
        h1 {{ margin: 0 0 10px; font-size: 22px; }}
        p {{ margin: 0; color: #aaa; font-size: 14px; }}
    </style>
</head>
<body>
    <div class="container">
        <h1>{message}</h1>
        <p>{closes}</p>
    </div>
    <script>
        window.setTimeout(() => window.close(), 3000);
    </script>
</body>
</html>"#
    ))
}

fn escape_html(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

/// The login window when the connection is rejected (missing permissions): it stays open to read the reason.
fn rejected_page(label: &str, reason: &str) -> Response {
    let language = crate::i18n::language();
    let title = tr!("app.desktop.login.rejected", platform = label);
    html(format!(
        r#"<!DOCTYPE html>
<html lang="{language}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{title}</title>
    <style>
        {PAGE_STYLE}
        .container {{ max-width: 520px; padding: 32px; }}
        h1 {{ margin: 0 0 12px; color: #f05b6a; font-size: 22px; }}
        p {{ margin: 0; color: #bbb; font-size: 14px; line-height: 1.5; }}
    </style>
</head>
<body>
    <div class="container">
        <h1>{title}</h1>
        <p>{}</p>
    </div>
</body>
</html>"#,
        escape_html(reason)
    ))
}

/// The panels get the real status, and the events of the new account (or none) start.
async fn account_changed(platform: &str) {
    status::notify_changed();
    super::platform_account_changed(platform, None).await;
}

/// Goes to the page of the platform, through the backend, to connect the account.
async fn oauth_start(platform: &'static str) -> Response {
    let url = crate::login::start(super::BACKEND, platform, "wavyn-app");
    no_store(axum::response::Redirect::to(&url).into_response())
}

/// Saves the tokens of the OAuth of the backend (the login window comes back here).
async fn oauth_callback(
    platform: &str,
    params: &std::collections::HashMap<String, String>,
) -> Response {
    let label = oauth::label(platform);
    let uses_client_id = platform != YOUTUBE;
    if let Some(error) = params.get("error") {
        tracing::warn!("[{label} OAuth] Ha devuelto un error: {error}");
        let reason = if error == "access_denied" {
            tr!("app.desktop.login.cancelled")
        } else {
            tr!("app.desktop.login.failed")
        };
        return rejected_page(label, reason);
    }
    let params = match crate::login::tokens(http(), super::BACKEND, platform, params).await {
        Ok(tokens) => tokens,
        Err(e) => {
            tracing::error!("[{label} OAuth] No se han podido recoger los tokens: {e:#}");
            return rejected_page(label, tr!("app.desktop.login.failed"));
        }
    };
    let get = |key: &str| params.get(key).filter(|v| !v.is_empty());
    let client_id = get("client_id");
    let (Some(access), Some(refresh), Some(expiry)) = (
        get("access_token"),
        get("refresh_token"),
        get("expiry_date"),
    ) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": "missing_tokens" }),
        );
    };
    if uses_client_id && client_id.is_none() {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": "missing_tokens" }),
        );
    }
    let Some(expires_at) = js::number_from_str(expiry).filter(|n| n.is_finite()) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": "invalid_expiry_date" }),
        );
    };
    // Kick lets uncheck the data to share: without every permission, the account isn't connected
    if platform == KICK {
        let rejection = match kick::missing_scopes(access).await {
            Ok(missing) if missing.is_empty() => None,
            Ok(missing) => {
                tracing::warn!("[Kick OAuth] {}", kick::missing_scopes_log(&missing));
                Some(kick::missing_scopes_message().to_string())
            }
            Err(e) => {
                tracing::error!("[{label} OAuth] No se pudieron comprobar los permisos: {e:#}");
                Some(tr!(
                    "app.desktop.api.couldntCheckTheAccountTryAgainIn",
                    label = label
                ))
            }
        };
        if let Some(rejection) = rejection {
            oauth::reject_connection(platform, &rejection).await;
            return rejected_page(label, &rejection);
        }
    }
    let key = |name: &str| settings::se_key(platform, name);
    if uses_client_id && let Some(client_id) = client_id {
        settings::set_logged(&key("widget_moderation_client_id"), client_id);
    }
    settings::set_logged(&key("widget_moderation_access_token"), access);
    settings::set_logged(&key("widget_moderation_refresh_token"), refresh);
    settings::set_logged(
        &key("widget_moderation_expires_at"),
        &js::format_number(expires_at),
    );
    if platform == TWITCH
        && let Err(e) = twitch::validate_connection().await
    {
        tracing::error!("[{label} OAuth] Error guardando los tokens: {e:#}");
        return reply(
            StatusCode::INTERNAL_SERVER_ERROR,
            json!({ "error": "token_storage_failed" }),
        );
    }
    account_changed(platform).await;
    tracing::info!("[{label} OAuth] Tokens guardados correctamente");
    success_page(label)
}

async fn oauth_delete(platform: &str) -> Response {
    if platform == YOUTUBE
        && let Some(token) = oauth::refresh_token(platform)
    {
        tokio::spawn(async move { crate::login::revoke_google(http(), &token).await });
    }
    oauth::clear_tokens(platform);
    if platform == TWITCH {
        twitch::invalidate_user();
    }
    account_changed(platform).await;
    tracing::info!(
        "[{} OAuth] Tokens eliminados correctamente",
        oauth::label(platform)
    );
    json_ok(json!({ "status": "success" }))
}

async fn twitch_oauth(Query(params): Params) -> Response {
    oauth_callback(TWITCH, &params).await
}

async fn twitch_oauth_delete() -> Response {
    oauth_delete(TWITCH).await
}

async fn kick_oauth(Query(params): Params) -> Response {
    oauth_callback(KICK, &params).await
}

async fn kick_oauth_delete() -> Response {
    oauth_delete(KICK).await
}

async fn youtube_oauth(Query(params): Params) -> Response {
    oauth_callback(YOUTUBE, &params).await
}

async fn youtube_oauth_delete() -> Response {
    oauth_delete(YOUTUBE).await
}

// ── TTS and URLs ─────────────────────────────────────────────────────────────────────────────────────────────────────

const TTS_VOICES: &str = include_str!("generated/tts-voices.json");

fn voices() -> &'static Value {
    static VOICES: std::sync::LazyLock<Value> = std::sync::LazyLock::new(|| {
        serde_json::from_str(TTS_VOICES).expect("generated/tts-voices.json")
    });
    &VOICES
}

/// Why /say can't be used now, for the Multi Chat; null if it can.
async fn tts_status() -> Response {
    let reason = super::tts::unavailable().map(super::tts::Unavailable::code);
    no_store(json_ok(json!({ "unavailable": reason })))
}

/// What happens to the service of the voices, for the notice on top of the pages: only if something reads aloud, or with
/// `?always=1` (the page of the text to speech).
async fn tts_service(Query(query): Query<std::collections::HashMap<String, String>>) -> Response {
    let problem = if query.contains_key("always") || super::voices::in_use() {
        super::voices::problem().await
    } else {
        None
    };
    no_store(json_ok(
        json!({ "problem": problem.map(super::voices::Problem::code) }),
    ))
}

async fn tts_voices() -> Response {
    json_ok(voices().clone())
}

async fn synthesize(message: &str, voice: &str) -> anyhow::Result<Vec<u8>> {
    use base64::Engine;
    let response = http()
        .post(super::voices::URL)
        .json(&json!({ "text": message, "voice": voice }))
        .timeout(Duration::from_secs(60))
        .send()
        .await?;
    if !response.status().is_success() {
        anyhow::bail!("{}", response.text().await.unwrap_or_default());
    }
    let result: Value = response.json().await?;
    let data = result
        .get("data")
        .and_then(Value::as_str)
        .filter(|d| !d.is_empty());
    match data {
        Some(data) if result.get("success") == Some(&Value::Bool(true)) => {
            Ok(base64::engine::general_purpose::STANDARD.decode(data)?)
        }
        _ => anyhow::bail!(
            "{}",
            result
                .get("error")
                .and_then(Value::as_str)
                .unwrap_or(tr!("app.desktop.api.tiktokDidntReturnAnyAudio"))
        ),
    }
}

async fn tts(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let Some(message) = text(&body, "text").map(str::trim).filter(|t| !t.is_empty()) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.theTextIsRequired") }),
        );
    };
    let Some(voice) = text(&body, "voice")
        .map(str::trim)
        .filter(|v| !v.is_empty())
    else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.theVoiceIsRequired") }),
        );
    };
    let valid = voices()
        .as_array()
        .is_some_and(|list| list.iter().any(|v| text(v, "id") == Some(voice)));
    if !valid {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "error": tr!("app.desktop.api.theSelectedVoiceIsNotValid") }),
        );
    }
    match synthesize(message, voice).await {
        Ok(audio) => (
            [
                (header::CONTENT_TYPE, "audio/mpeg"),
                (header::CACHE_CONTROL, "no-store"),
            ],
            audio,
        )
            .into_response(),
        // It can't be reached: it isn't an error of the app
        Err(e)
            if e.downcast_ref::<reqwest::Error>()
                .is_some_and(|e| e.is_connect() || e.is_timeout()) =>
        {
            tracing::warn!("[TTS] El servicio de voces no responde: {e:#}");
            let message = match super::voices::failed().await {
                Some(super::voices::Problem::LaLiga) => tr!("app.voices.laliga"),
                _ => tr!("app.voices.down"),
            };
            reply(StatusCode::SERVICE_UNAVAILABLE, json!({ "error": message }))
        }
        Err(e) => {
            tracing::error!("[TTS] Error generando audio: {e:#}");
            reply(
                StatusCode::INTERNAL_SERVER_ERROR,
                json!({ "error": e.to_string() }),
            )
        }
    }
}

/// Opens an http(s) URL in the browser of the system.
async fn open_url(body: Bytes) -> Response {
    let body = body_json(&body).unwrap_or_default();
    let Some(url) = text(&body, "url").filter(|u| !u.is_empty()) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": "URL no proporcionada" }),
        );
    };
    let Ok(url) = reqwest::Url::parse(url) else {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": tr!("app.desktop.api.invalidUrl") }),
        );
    };
    if url.scheme() != "http" && url.scheme() != "https" {
        return reply(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": tr!("app.desktop.api.onlyHttpAndHttpsUrlsAreAllowed") }),
        );
    }
    match crate::winsys::open_url(url.as_str()) {
        Ok(()) => json_ok(json!({ "ok": true })),
        Err(e) => {
            tracing::error!("[OpenURL] Error: {e}");
            reply(
                StatusCode::INTERNAL_SERVER_ERROR,
                json!({ "ok": false, "error": tr!("app.desktop.api.couldntOpenTheUrl") }),
            )
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Two routes that clash only fail when the router is made: the app wouldn't start.
    #[test]
    fn the_routes_dont_clash() {
        let _ = router::<()>();
    }

    #[test]
    fn the_change_of_the_stream_is_checked() {
        let body = json!({ "title": "  Hola  ", "platforms": ["twitch", "otra"], "categories": { "kick": "15" } });
        assert_eq!(
            stream_change(&body).unwrap(),
            StreamChange {
                title: Some("Hola"),
                platforms: vec!["twitch"],
                twitch_category: None,
                kick_category: Some("15"),
                twitch_tags: None,
                kick_tags: None,
            }
        );
        let body = json!({ "tags": { "twitch": ["#Español", "español", " ", "Chill"] } });
        let tags = stream_change(&body).unwrap();
        assert_eq!(
            tags.twitch_tags,
            Some(vec!["Español".to_string(), "Chill".to_string()])
        );
        assert!(stream_change(&json!({ "tags": { "twitch": ["con espacio"] } })).is_err());
        assert!(stream_change(&json!({ "tags": { "kick": ["con espacio"] } })).is_ok());
        assert_eq!(
            stream_change(&json!({ "tags": { "kick": [] } }))
                .unwrap()
                .kick_tags,
            Some(vec![])
        );
        let long = "a".repeat(101);
        assert!(stream_change(&json!({ "title": long, "platforms": ["twitch"] })).is_ok());
        assert!(stream_change(&json!({ "title": long, "platforms": ["youtube"] })).is_err());
        assert!(stream_change(&json!({ "title": "Hola", "platforms": [] })).is_err());
        assert!(stream_change(&json!({ "platforms": ["kick"] })).is_err());
    }

    #[test]
    fn credentials_are_secret() {
        assert!(is_secret("streamelements.twitch.jwt"));
        assert!(is_secret(
            "streamelements.kick.widget_moderation_access_token"
        ));
        assert!(is_secret(
            "streamelements.kick.widget_moderation_refresh_token"
        ));
        assert!(!is_secret("streamelements.kick.widget_moderation_url"));
        assert!(!is_secret("application.auto_start"));
    }

    #[test]
    fn merge_coerces_to_the_defaults() {
        let defaults = json!({ "size": 10, "name": "a", "on": true, "style": { "color": "#fff", "width": 2 }, "list": [1] });
        let stored = json!({ "size": "12", "name": 5, "on": 0, "style": { "width": "x" }, "list": "no", "extra": 1 });
        let merged = merge_settings(&defaults, &stored);
        assert_eq!(
            merged,
            json!({ "size": 12, "name": "5", "on": false, "style": { "color": "#fff", "width": 2 }, "list": [1], "extra": 1 })
        );
    }

    #[test]
    fn overlays_are_generated() {
        for (id, _) in OVERLAY_ROUTES {
            let (key, defaults) = overlay(id);
            assert!(!key.is_empty(), "{id}");
            assert!(defaults.is_object(), "{id}");
        }
        assert!(voices().as_array().is_some_and(|v| !v.is_empty()));
    }
}
