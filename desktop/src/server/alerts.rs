//! The alerts: their queue in the database, the settings of each type and variant (shared/alerts, shared/models), the
//! view sent to the overlay, and the scheduler that plays them one at a time while the overlay is connected.

use crate::i18n::tr;
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};

use rusqlite::{OptionalExtension, Row, named_params, params};
use serde_json::{Map, Value, json};
use tokio::sync::{Notify, oneshot};

use super::{db, js, kick, msg, settings, twitch, ws};

pub const PENDING: &str = "pending";
pub const PLAYING: &str = "playing";
pub const COMPLETED: &str = "completed";

const MAX_HISTORY: i64 = 1000;
const AUDIO_TIMEOUT: Duration = Duration::from_secs(60);
/// From resuming the alerts to the first one of the queue, so it doesn't come out at the same time as the click.
const RESUME_DELAY: Duration = Duration::from_secs(1);
/// Fallback check in case the queue changes without notify().
const FALLBACK_INTERVAL: Duration = Duration::from_secs(2);

/// How often it checks whether the stream has started.
const AUTO_RESUME_INTERVAL: Duration = Duration::from_secs(20);

/// The providers of the test alerts (panel and StreamElements): not kept in the history.
pub fn is_test_provider(provider: &str) -> bool {
    matches!(provider, "DashboardTest" | "StreamElementsTest")
}

// ── Definitions (shared/alerts/AlertRegistry.ts) ─────────────────────────────────────────────────────────────────────

pub struct Definition {
    pub id: &'static str,
    /// The field of the payload the variants compare (variantsRule.field).
    pub field: Option<&'static str>,
    /// Variants chosen only by the selector (the cost of a reward is fixed).
    pub without_threshold: bool,
    pub selector: Option<&'static str>,
}

const fn def(id: &'static str, field: Option<&'static str>) -> Definition {
    Definition {
        id,
        field,
        without_threshold: false,
        selector: None,
    }
}

const FOLLOW: Definition = def("follow", None);
const SUBSCRIBE: Definition = def("subscribe", Some("months"));
const TWITCH_SUBSCRIBE: Definition = Definition {
    selector: Some("tier"),
    ..def("subscribe", Some("months"))
};
const SUBSCRIBE_GIFTED: Definition = def("subscribe-gifted", Some("count"));
const SUBSCRIBE_PRIME: Definition = def("subscribe-prime", Some("months"));
const RAID: Definition = def("raid", Some("viewers"));
const TIP: Definition = def("tip", Some("amount"));
const CHEER: Definition = def("cheer", Some("bits"));
const REDEMPTION: Definition = Definition {
    without_threshold: true,
    selector: Some("rewardId"),
    ..def("redemption", Some("cost"))
};
const KICKS: Definition = def("kicks", Some("kicks"));

static TWITCH: [&Definition; 8] = [
    &FOLLOW,
    &TWITCH_SUBSCRIBE,
    &SUBSCRIBE_GIFTED,
    &SUBSCRIBE_PRIME,
    &RAID,
    &TIP,
    &CHEER,
    &REDEMPTION,
];
static KICK: [&Definition; 6] = [
    &FOLLOW,
    &SUBSCRIBE,
    &SUBSCRIBE_GIFTED,
    &TIP,
    &KICKS,
    &REDEMPTION,
];
static YOUTUBE: [&Definition; 4] = [&FOLLOW, &SUBSCRIBE, &SUBSCRIBE_GIFTED, &TIP];

/// The definition of a type for a platform; if the platform doesn't have it, Twitch's (it has all the types).
pub fn definition(platform: &str, kind: &str) -> Option<&'static Definition> {
    let list: &[&Definition] = match platform {
        "kick" => &KICK,
        "youtube" => &YOUTUBE,
        _ => &TWITCH,
    };
    list.iter()
        .chain(TWITCH.iter())
        .find(|d| d.id == kind)
        .copied()
}

/// The minimum of the field of each type (shared/alerts/AlertThresholds.ts).
fn threshold_minimum(kind: &str) -> f64 {
    match kind {
        "cheer" | "raid" | "subscribe-gifted" => 1.0,
        "tip" => 0.01,
        _ => 0.0,
    }
}

/// The types whose alert can read the message aloud (EventsWithMessage).
fn supports_tts(kind: &str) -> bool {
    matches!(
        kind,
        "subscribe" | "tip" | "cheer" | "subscribe-prime" | "redemption" | "kicks"
    )
}

fn placeholder(key: &str) -> Option<String> {
    settings::defaults().get(key).map(js::string)
}

// ── Settings (shared/models/AlertSettingsStorage.ts, AlertVisualSettings.ts, CustomOverlaySettings.ts) ─────────────

fn default_text_style(font_size: u32, font_weight: u32) -> Value {
    json!({
        "visible": true, "fontId": "", "fontFamily": "Arial", "fontSize": font_size, "fontWeight": font_weight,
        "color": "#ffffff", "align": "center"
    })
}

fn default_visual() -> Value {
    json!({
        "maxWidth": 700,
        "maxHeight": 500,
        "backgroundColor": "#000000",
        "imageStyle": { "visible": true, "align": "center", "maxWidth": 300, "maxHeight": 200 },
        "titleStyle": default_text_style(30, 700),
        "subtitleStyle": default_text_style(28, 400),
        "messageStyle": default_text_style(28, 400)
    })
}

/// parseAlertVisualSettings: the stored JSON over the defaults (also each style).
fn parse_visual(value: Option<&str>) -> Value {
    let defaults = default_visual();
    let Some(text) = value.filter(|t| !t.is_empty()) else {
        return defaults;
    };
    let Ok(parsed) = serde_json::from_str::<Value>(text) else {
        return defaults;
    };
    let mut result = js::spread(&defaults, &parsed);
    for style in ["imageStyle", "titleStyle", "subtitleStyle", "messageStyle"] {
        let merged = js::spread(&defaults[style], parsed.get(style).unwrap_or(&Value::Null));
        result[style] = merged;
    }
    result
}

/// parseCustomOverlaySettings.
pub fn parse_custom(value: &Value) -> Value {
    let text = |key: &str| {
        value
            .get(key)
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_string()
    };
    let mut result = js::spread(
        &json!({ "isCustom": false, "html": "", "js": "", "css": "" }),
        value,
    );
    result["isCustom"] = json!(value.get("isCustom") == Some(&Value::Bool(true)));
    result["html"] = json!(text("html"));
    result["js"] = json!(text("js"));
    result["css"] = json!(text("css"));
    result
}

fn default_variant(kind: &str, raw: &HashMap<String, String>, key: &str) -> Value {
    let get = |field: &str| raw.get(&format!("{key}.{field}")).cloned();
    let mut variant = json!({
        "id": "default",
        "threshold": js::json_number(threshold_minimum(kind)),
        "title": get("title").unwrap_or_default(),
        "subtitle": get("subtitle").unwrap_or_default(),
        "image": get("image"),
        "sound": get("sound"),
        "visual": parse_visual(get("visual").as_deref()),
        "custom": parse_custom(&Value::Null)
    });
    if supports_tts(kind) {
        let mut tts = json!({ "enabled": get("tts.enabled").as_deref() == Some("true") });
        if let Some(voice) = get("tts.voice") {
            tts["voice"] = json!(voice);
        }
        variant["tts"] = tts;
    }
    variant
}

fn normalize_variant(variant: &Value, kind: &str) -> Value {
    let mut normalized = variant.clone();
    if !normalized.is_object() {
        normalized = json!({});
    }
    normalized["custom"] = parse_custom(variant.get("custom").unwrap_or(&Value::Null));
    let object = normalized.as_object_mut().expect("object");
    if supports_tts(kind) {
        let tts = js::spread(
            &json!({ "enabled": false }),
            variant.get("tts").unwrap_or(&Value::Null),
        );
        object.insert("tts".into(), tts);
    } else {
        object.remove("tts");
    }
    normalized
}

/// getAlertSettings: (the default variant, the variants).
fn alert_settings(kind: &str, raw: &HashMap<String, String>, key: &str) -> (Value, Vec<Value>) {
    let fallback = || (default_variant(kind, raw, key), Vec::new());
    let Some(data) = raw.get(&format!("{key}.data")).filter(|d| !d.is_empty()) else {
        return fallback();
    };
    let Ok(parsed) = serde_json::from_str::<Value>(data) else {
        return fallback();
    };
    let (Some(default), Some(variants)) = (
        parsed.get("default").filter(|d| !d.is_null()),
        parsed.get("variants").and_then(Value::as_array),
    ) else {
        return fallback();
    };
    (
        normalize_variant(default, kind),
        variants
            .iter()
            .map(|v| normalize_variant(v, kind))
            .collect(),
    )
}

fn threshold(variant: &Value) -> f64 {
    variant
        .get("threshold")
        .and_then(js::number)
        .unwrap_or(f64::NAN)
}

fn resolve_threshold<'a>(variants: &[&'a Value], value: f64) -> Option<&'a Value> {
    let mut selected = None;
    for variant in variants {
        if value >= threshold(variant) {
            selected = Some(*variant);
        } else {
            break;
        }
    }
    selected
}

/// resolveAlertVariant: the variant for the value of the field (and the selector).
fn resolve_variant<'a>(
    default: &'a Value,
    variants: &'a [Value],
    value: f64,
    selector: Option<(&str, String)>,
) -> &'a Value {
    let mut sorted: Vec<&Value> = variants.iter().collect();
    sorted.sort_by(|a, b| {
        threshold(a)
            .partial_cmp(&threshold(b))
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    let condition = |variant: &Value, field: &str| {
        variant
            .get("conditions")
            .and_then(|c| c.get(field))
            .cloned()
    };
    if let Some((field, selected)) = selector {
        let matching: Vec<&Value> = sorted
            .iter()
            .copied()
            .filter(|v| {
                condition(v, field).as_ref().and_then(Value::as_str) == Some(selected.as_str())
            })
            .collect();
        if let Some(variant) = resolve_threshold(&matching, value) {
            return variant;
        }
        let general: Vec<&Value> = sorted
            .iter()
            .copied()
            .filter(|v| match condition(v, field) {
                None | Some(Value::Null) => true,
                Some(Value::String(s)) => s.is_empty() || s == "all",
                Some(Value::Bool(false)) => true,
                Some(Value::Number(n)) => n.as_f64() == Some(0.0),
                _ => false,
            })
            .collect();
        return resolve_threshold(&general, value).unwrap_or(default);
    }
    resolve_threshold(&sorted, value).unwrap_or(default)
}

/// A reward of the points left without an alert in the general variant (`mutedRewards`), whatever its own variant says.
fn is_muted(default: &Value, payload: &Value) -> bool {
    payload
        .get("rewardId")
        .filter(|id| id.is_string())
        .is_some_and(|id| {
            default
                .get("mutedRewards")
                .and_then(Value::as_array)
                .is_some_and(|muted| muted.contains(id))
        })
}

pub struct Resolved {
    pub enabled: String,
    pub variant_enabled: bool,
    pub duration: String,
    pub priority: String,
    pub title: Value,
    pub subtitle: Value,
    pub image: Value,
    pub sound: Value,
    pub sound_volume: Value,
    pub tts: Option<Value>,
    pub visual: Value,
    pub custom: Value,
}

/// resolveAlertSettings: the settings of the type and of the variant that the payload gets.
pub fn resolve_settings(platform: &str, definition: &Definition, payload: &Value) -> Resolved {
    let key = format!("streamelements.{platform}.{}", definition.id);
    let mut raw = HashMap::new();
    // The fields of the definition, with their placeholders (defaults.json)
    for (field, has_placeholder) in [
        ("title", true),
        ("subtitle", true),
        ("duration", true),
        ("priority", true),
        ("sound", false),
        ("image", false),
        ("enabled", false),
    ]
    .into_iter()
    .chain(definition.field.map(|_| ("variants", false)))
    {
        let full = format!("{key}.{field}");
        let value = settings::get(&full)
            .or_else(|| {
                has_placeholder
                    .then(|| {
                        placeholder(&format!(
                            "streamelements.{platform}.{}.{field}",
                            definition.id
                        ))
                    })
                    .flatten()
            })
            .unwrap_or_default();
        raw.insert(full, value);
    }
    if let Some(data) = settings::get_non_empty(&format!("{key}.data")) {
        raw.insert(format!("{key}.data"), data);
    }
    let (default, variants) = alert_settings(definition.id, &raw, &key);
    let muted = is_muted(&default, payload);

    let variant = match definition.field {
        Some(field) => {
            let value = if definition.without_threshold {
                9_007_199_254_740_991.0
            } else {
                payload
                    .get(field)
                    .filter(|v| !v.is_null())
                    .map(|v| js::number(v).unwrap_or(f64::NAN))
                    .unwrap_or(0.0)
            };
            // The tier only exists in Twitch; the rest of the selectors (the reward of the points) in all
            let selector = definition
                .selector
                .filter(|s| *s != "tier" || platform == "twitch")
                .map(|s| {
                    let selected = payload
                        .get(s)
                        .filter(|v| !v.is_null())
                        .map(js::string)
                        .unwrap_or_else(|| {
                            if s == "tier" {
                                "1".into()
                            } else {
                                String::new()
                            }
                        });
                    (s, selected)
                });
            resolve_variant(&default, &variants, value, selector).clone()
        }
        None => default,
    };

    let or = |field: &str, fallback: Value| {
        variant
            .get(field)
            .filter(|v| !v.is_null())
            .cloned()
            .unwrap_or(fallback)
    };
    Resolved {
        enabled: settings::get(&format!("{key}.enabled")).unwrap_or_else(|| "true".into()),
        variant_enabled: !muted && variant.get("enabled") != Some(&Value::Bool(false)),
        duration: settings::get(&format!("{key}.duration")).unwrap_or_else(|| "5000".into()),
        priority: settings::get(&format!("{key}.priority")).unwrap_or_else(|| "0".into()),
        title: variant.get("title").cloned().unwrap_or(Value::Null),
        subtitle: variant.get("subtitle").cloned().unwrap_or(Value::Null),
        image: or("image", json!("")),
        sound: or("sound", json!("")),
        sound_volume: or("soundVolume", json!(1)),
        tts: variant.get("tts").cloned(),
        visual: variant.get("visual").cloned().unwrap_or(Value::Null),
        custom: {
            // Only the design in use: the other saved ones stay in the settings
            let mut custom = parse_custom(variant.get("custom").unwrap_or(&Value::Null));
            if let Some(fields) = custom.as_object_mut() {
                fields.remove("designs");
                fields.remove("designId");
            }
            custom
        },
    }
}

/// TemplateEngine.render: {name} → the value of the context ({user}: its display name).
fn render(template: &Value, context: &Map<String, Value>) -> String {
    let template = match template {
        Value::String(s) => s.clone(),
        Value::Null => String::new(),
        other => js::string(other),
    };
    let mut out = String::new();
    let mut rest = template.as_str();
    while let Some(start) = rest.find('{') {
        let after = &rest[start + 1..];
        // Non greedy and without crossing lines, as /\{(.*?)\}/g
        let Some(end) = after.find(['}', '\n', '\r']) else {
            break;
        };
        if after.as_bytes()[end] != b'}' {
            out.push_str(&rest[..start + 1 + end]);
            rest = &after[end..];
            continue;
        }
        out.push_str(&rest[..start]);
        let name = after[..end].trim();
        let value = if name == "user" {
            context
                .get("user")
                .and_then(|u| u.get("displayName"))
                .cloned()
        } else {
            context.get(name).cloned()
        };
        if let Some(value) = value.filter(|v| !v.is_null()) {
            out.push_str(&js::string(&value));
        }
        rest = &after[end + 1..];
    }
    out.push_str(rest);
    out
}

/// GenericResolver.build: what the overlay shows.
fn build_view(alert: &Alert) -> anyhow::Result<Value> {
    let payload = if alert.payload.is_null() {
        json!({})
    } else {
        alert.payload.clone()
    };
    let mut context = payload.as_object().cloned().unwrap_or_default();
    if alert.kind == "subscribe" {
        let tier = payload
            .get("tier")
            .filter(|v| !v.is_null())
            .map(js::string)
            .unwrap_or_default();
        context.insert("tier".into(), json!(format!("Tier {tier}")));
        context.insert(
            "months".into(),
            payload
                .get("months")
                .filter(|v| !v.is_null())
                .cloned()
                .unwrap_or(json!(1)),
        );
    }
    let definition = definition(&alert.platform, &alert.kind).ok_or_else(|| {
        anyhow::anyhow!(tr!(
            "app.desktop.alerts.alertDefinitionNotFoundFor",
            kind = alert.kind
        ))
    })?;
    let settings = resolve_settings(&alert.platform, definition, &payload);
    let visual_text = match &settings.visual {
        Value::Null => None,
        other => Some(other.to_string()),
    };
    let non_empty = |value: &Value| match value {
        Value::String(s) if s.is_empty() => Value::Null,
        Value::Bool(false) | Value::Null => Value::Null,
        Value::Number(n) if n.as_f64() == Some(0.0) => Value::Null,
        other => other.clone(),
    };
    let mut view = json!({
        "id": alert.id,
        "type": alert.kind,
        "platform": alert.platform,
        "title": render(&settings.title, &context),
        "subtitle": render(&settings.subtitle, &context),
        "duration": js::json_number(js::number_from_str(&settings.duration).unwrap_or(f64::NAN)),
        "sound": non_empty(&settings.sound),
        "soundVolume": settings.sound_volume,
        "image": non_empty(&settings.image),
        "visual": parse_visual(visual_text.as_deref()),
        "custom": settings.custom,
        "enabled": settings.enabled == "true" && settings.variant_enabled,
        "priority": js::json_number(js::number_from_str(&settings.priority).unwrap_or(f64::NAN)),
        "payload": payload
    });
    if let Some(tts) = settings.tts {
        view["tts"] = tts;
    }
    Ok(view)
}

// ── Repository ───────────────────────────────────────────────────────────────────────────────────────────────────────

#[derive(Clone)]
pub struct Alert {
    pub id: String,
    pub platform: String,
    pub kind: String,
    pub provider: String,
    pub payload: Value,
    pub status: String,
    pub priority: f64,
    pub created_at: i64,
    pub started_at: Option<i64>,
    pub finished_at: Option<i64>,
}

impl Alert {
    pub fn to_json(&self) -> Value {
        json!({
            "id": self.id,
            "platform": self.platform,
            "type": self.kind,
            "provider": self.provider,
            "payload": self.payload,
            "status": self.status,
            "priority": js::json_number(self.priority),
            "created_at": self.created_at,
            "started_at": self.started_at,
            "finished_at": self.finished_at
        })
    }

    fn from_row(row: &Row) -> rusqlite::Result<Self> {
        let payload: String = row.get("payload")?;
        Ok(Self {
            id: row.get("id")?,
            platform: row.get("platform")?,
            kind: row.get("type")?,
            provider: row.get("provider")?,
            payload: serde_json::from_str(&payload).unwrap_or(Value::Null),
            status: row.get("status")?,
            priority: row.get("priority")?,
            created_at: row.get("created_at")?,
            started_at: row.get("started_at")?,
            finished_at: row.get("finished_at")?,
        })
    }
}

fn logged<T: Default>(result: rusqlite::Result<T>) -> T {
    result.unwrap_or_else(|e| {
        tracing::error!("[Alerts] {e}");
        T::default()
    })
}

pub mod repository {
    use super::*;

    pub fn create(alert: &Alert) -> rusqlite::Result<()> {
        db::with(|db| {
            db.prepare_cached(
                "INSERT INTO alerts (id, platform, type, provider, payload, status, priority, created_at, started_at, finished_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            )?
            .execute(params![
                alert.id,
                alert.platform,
                alert.kind,
                alert.provider,
                alert.payload.to_string(),
                alert.status,
                alert.priority,
                alert.created_at,
                alert.started_at,
                alert.finished_at
            ])?;
            Ok(())
        })
    }

    /// Changes the payload (the state of a redemption in the feed).
    pub fn update_payload(id: &str, payload: &Value) -> bool {
        logged(db::with(|db| {
            Ok(db
                .prepare_cached("UPDATE alerts SET payload=? WHERE id=?")?
                .execute(params![payload.to_string(), id])?
                > 0)
        }))
    }

    fn one(sql: &str, args: impl rusqlite::Params) -> Option<Alert> {
        logged(db::with(|db| {
            db.prepare_cached(sql)?
                .query_row(args, Alert::from_row)
                .optional()
        }))
    }

    fn many(sql: &str, args: impl rusqlite::Params) -> Vec<Alert> {
        logged(db::with(|db| {
            let mut statement = db.prepare_cached(sql)?;
            let rows = statement.query_map(args, Alert::from_row)?;
            rows.collect()
        }))
    }

    pub fn get(id: &str) -> Option<Alert> {
        one("SELECT * FROM alerts WHERE id=? LIMIT 1", [id])
    }

    pub fn next_pending() -> Option<Alert> {
        one(
            "SELECT * FROM alerts WHERE status=? ORDER BY priority DESC, created_at ASC LIMIT 1",
            [PENDING],
        )
    }

    pub fn pending() -> Vec<Alert> {
        many(
            "SELECT * FROM alerts WHERE status=? ORDER BY priority DESC, created_at ASC",
            [PENDING],
        )
    }

    pub fn complete_pending(id: &str) -> bool {
        logged(db::with(|db| {
            Ok(db
                .prepare_cached(
                    "UPDATE alerts SET status=?, finished_at=? WHERE id=? AND status=?",
                )?
                .execute(params![COMPLETED, db::now_ms(), id, PENDING])?
                > 0)
        }))
    }

    pub fn remove_pending(id: &str) -> bool {
        logged(db::with(|db| {
            Ok(db
                .prepare_cached("DELETE FROM alerts WHERE id=? AND status=?")?
                .execute(params![id, PENDING])?
                > 0)
        }))
    }

    /// A completed one, back to the queue.
    pub fn queue_again(id: &str) -> bool {
        logged(db::with(|db| {
            Ok(db
                .prepare_cached("UPDATE alerts SET status=? WHERE id=? AND status=?")?
                .execute(params![PENDING, id, COMPLETED])?
                > 0)
        }))
    }

    /// Completed, with the times it had.
    pub fn restore(id: &str, started_at: Option<i64>, finished_at: Option<i64>) {
        logged(db::with(|db| {
            db.prepare_cached(
                "UPDATE alerts SET status=?, started_at=?, finished_at=? WHERE id=?",
            )?
            .execute(params![COMPLETED, started_at, finished_at, id])?;
            Ok(())
        }))
    }

    pub fn set_playing(id: &str) {
        logged(db::with(|db| {
            db.prepare_cached("UPDATE alerts SET status=?, started_at=? WHERE id=?")?
                .execute(params![PLAYING, db::now_ms(), id])?;
            Ok(())
        }))
    }

    pub fn playing() -> Option<Alert> {
        one("SELECT * FROM alerts WHERE status=? LIMIT 1", [PLAYING])
    }

    pub fn set_completed(id: &str) {
        logged(db::with(|db| {
            db.prepare_cached("UPDATE alerts SET status=?, finished_at=? WHERE id=?")?
                .execute(params![COMPLETED, db::now_ms(), id])?;
            // Only the most recent completed alerts are kept
            db.prepare_cached(
                "DELETE FROM alerts WHERE status=? AND id NOT IN (
                    SELECT id FROM alerts WHERE status=? ORDER BY finished_at DESC LIMIT ?)",
            )?
            .execute(params![COMPLETED, COMPLETED, MAX_HISTORY])?;
            Ok(())
        }))
    }

    pub fn remove(id: &str) {
        logged(db::with(|db| {
            db.prepare_cached("DELETE FROM alerts WHERE id=?")?
                .execute([id])?;
            Ok(())
        }))
    }

    const HISTORY_WHERE: &str =
        "status=? AND NOT (type IN ('redemption', 'kicks') AND started_at IS NULL)";

    /// The alerts played (without the redemptions and KICKs that didn't show an alert: they are only in the feed).
    pub fn history(page: i64, limit: i64) -> Vec<Alert> {
        let limit = limit.max(1);
        let offset = (page.max(1) - 1) * limit;
        many(
            &format!(
                "SELECT * FROM alerts WHERE {HISTORY_WHERE} ORDER BY created_at DESC LIMIT ? OFFSET ?"
            ),
            params![COMPLETED, limit, offset],
        )
    }

    /// The last one that was shown.
    pub fn last_played() -> Option<Alert> {
        one(
            "SELECT * FROM alerts WHERE status=? AND started_at IS NOT NULL ORDER BY started_at DESC LIMIT 1",
            [COMPLETED],
        )
    }

    pub fn history_count() -> i64 {
        logged(db::with(|db| {
            db.prepare_cached(&format!(
                "SELECT COUNT(*) FROM alerts WHERE {HISTORY_WHERE}"
            ))?
            .query_row([COMPLETED], |row| row.get(0))
        }))
    }

    #[derive(Default)]
    pub struct FeedFilters {
        pub platforms: Option<Vec<String>>,
        pub types: Option<Vec<String>>,
        /// Text to look for in the user or the message.
        pub search: Option<String>,
    }

    /// The lists travel as JSON, so the statement is always the same.
    const FEED_WHERE: &str = "
        provider NOT IN ('DashboardTest', 'StreamElementsTest')
          AND (@platforms IS NULL OR platform IN (SELECT value FROM json_each(@platforms)))
          AND (@types IS NULL OR type IN (SELECT value FROM json_each(@types)))
          AND (
              @search IS NULL
              OR json_extract(payload, '$.user.displayName') LIKE @search ESCAPE '!'
              OR json_extract(payload, '$.user.username') LIKE @search ESCAPE '!'
              OR json_extract(payload, '$.message') LIKE @search ESCAPE '!'
          )";

    fn feed_params(filters: &FeedFilters) -> (Option<String>, Option<String>, Option<String>) {
        let search = filters
            .search
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| {
                // The LIKE wildcards written by the user are searched literally
                let escaped: String = s
                    .chars()
                    .flat_map(|c| {
                        if matches!(c, '!' | '%' | '_') {
                            vec!['!', c]
                        } else {
                            vec![c]
                        }
                    })
                    .collect();
                format!("%{escaped}%")
            });
        (
            filters
                .platforms
                .as_ref()
                .map(|p| serde_json::to_string(p).unwrap_or_default()),
            filters
                .types
                .as_ref()
                .map(|t| serde_json::to_string(t).unwrap_or_default()),
            search,
        )
    }

    /// The activity feed: alerts in any state, newest first.
    pub fn feed(filters: &FeedFilters, page: i64, limit: i64) -> Vec<Alert> {
        let limit = limit.max(1);
        let offset = (page.max(1) - 1) * limit;
        let (platforms, types, search) = feed_params(filters);
        many(
            &format!(
                "SELECT * FROM alerts WHERE {FEED_WHERE} ORDER BY created_at DESC LIMIT @limit OFFSET @offset"
            ),
            named_params! {
                "@platforms": platforms, "@types": types, "@search": search, "@limit": limit, "@offset": offset
            },
        )
    }

    pub fn feed_count(filters: &FeedFilters) -> i64 {
        let (platforms, types, search) = feed_params(filters);
        logged(db::with(|db| {
            db.prepare_cached(&format!("SELECT COUNT(*) FROM alerts WHERE {FEED_WHERE}"))?
                .query_row(
                    named_params! { "@platforms": platforms, "@types": types, "@search": search },
                    |row| row.get(0),
                )
        }))
    }

    /// How many alerts of each type, with the rest of the filters (for the filters by type).
    pub fn feed_type_counts(filters: &FeedFilters) -> Map<String, Value> {
        let (platforms, _, search) = feed_params(filters);
        logged(db::with(|db| {
            let mut statement = db.prepare_cached(&format!(
                "SELECT type, COUNT(*) FROM alerts WHERE {FEED_WHERE} GROUP BY type"
            ))?;
            let rows = statement.query_map(
                named_params! { "@platforms": platforms, "@types": None::<String>, "@search": search },
                |row| Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)?)),
            )?;
            let mut counts = Map::new();
            for row in rows {
                let (kind, total) = row?;
                counts.insert(kind, json!(total));
            }
            Ok(counts)
        }))
    }

    pub fn reset_playing() {
        logged(db::with(|db| {
            db.prepare_cached(
                "UPDATE alerts SET status=?, started_at=NULL, finished_at=NULL WHERE status=?",
            )?
            .execute(params![PENDING, PLAYING])?;
            Ok(())
        }))
    }
}

// ── Service ──────────────────────────────────────────────────────────────────────────────────────────────────────────

fn type_setting(platform: &str, kind: &str, field: &str) -> Option<String> {
    settings::get(&format!("streamelements.{platform}.{kind}.{field}"))
}

fn configured_priority(platform: &str, kind: &str) -> f64 {
    js::number_or_zero(type_setting(platform, kind, "priority").as_deref())
}

/// Whether a real event shows an alert: the type is enabled ("Activada") and so is the variant it gets.
pub fn should_alert(platform: &str, kind: &str, payload: &Value) -> bool {
    if type_setting(platform, kind, "enabled").as_deref() == Some("false") {
        return false;
    }
    let Some(definition) = definition(platform, kind).filter(|d| d.field.is_some()) else {
        return true;
    };
    let payload = if payload.is_null() {
        json!({})
    } else {
        payload.clone()
    };
    resolve_settings(platform, definition, &payload).variant_enabled
}

fn notify_changed() {
    ws::broadcast(msg::ALERTS_UPDATED, json!({}));
    SCHEDULER.notify();
}

#[allow(clippy::too_many_arguments)]
fn insert(
    id: String,
    platform: &str,
    kind: &str,
    provider: &str,
    payload: Value,
    status: &str,
    priority: f64,
    created_at: i64,
    finished_at: Option<i64>,
) -> Option<String> {
    let alert = Alert {
        id,
        platform: platform.into(),
        kind: kind.into(),
        provider: provider.into(),
        payload,
        status: status.into(),
        priority,
        created_at,
        started_at: None,
        finished_at,
    };
    if let Err(e) = repository::create(&alert) {
        tracing::error!("[Alerts] No se pudo guardar la alerta: {e}");
        return None;
    }
    notify_changed();
    Some(alert.id)
}

/// Queues an alert. The real ones of a disabled type aren't created; the tests are. Without a priority, the one set for
/// the type.
pub fn create(
    platform: &str,
    kind: &str,
    provider: &str,
    payload: Value,
    priority: Option<f64>,
    created_at: Option<i64>,
) -> Option<String> {
    if !is_test_provider(provider) && !should_alert(platform, kind, &payload) {
        return None;
    }
    insert(
        uuid::Uuid::new_v4().to_string(),
        platform,
        kind,
        provider,
        payload,
        PENDING,
        priority.unwrap_or_else(|| configured_priority(platform, kind)),
        created_at.unwrap_or_else(db::now_ms),
        None,
    )
}

/// A test alert sent from the panel, with the minimums (bits, viewers...) of each type.
pub fn create_test(kind: &str, data: &Value) -> Option<String> {
    let platform = data
        .get("platform")
        .and_then(Value::as_str)
        .unwrap_or_default()
        .to_string();
    let mut payload = match kind {
        "subscribe" => json!({ "months": 1, "tier": "", "message": "" }),
        "subscribe-prime" => json!({ "months": 1, "tier": "1", "message": "" }),
        "tip" | "cheer" => json!({ "message": "" }),
        "redemption" => {
            json!({ "reward": tr!("app.desktop.alerts.testReward"), "rewardId": "test", "cost": 1000, "message": "" })
        }
        "kicks" => json!({ "kicks": 100, "gift": "", "message": "" }),
        _ => json!({}),
    };
    if let Some(fields) = data.as_object() {
        for (key, value) in fields {
            if key != "platform" {
                payload[key] = value.clone();
            }
        }
    }
    if let Some(field) = definition(&platform, kind).and_then(|d| d.field)
        && let Some(value) = payload.get(field).and_then(Value::as_f64)
        && value < threshold_minimum(kind)
    {
        return None;
    }
    create(&platform, kind, "DashboardTest", payload, None, None)
}

/// An event that always stays in the activity feed with its own id (redemptions, KICKs): queued if its alert is on.
pub fn create_feed_event(
    platform: &str,
    kind: &str,
    id: &str,
    provider: &str,
    payload: Value,
    created_at: i64,
) {
    let alert = should_alert(platform, kind, &payload);
    // Without an alert: only in the feed, already finished and not played (out of the history)
    insert(
        id.into(),
        platform,
        kind,
        provider,
        payload,
        if alert { PENDING } else { COMPLETED },
        configured_priority(platform, kind),
        created_at,
        (!alert).then_some(created_at),
    );
}

/// A past event (recovered from StreamElements): in the feed and the history with its date, already finished.
pub fn create_past(platform: &str, kind: &str, provider: &str, payload: Value, created_at: i64) {
    insert(
        uuid::Uuid::new_v4().to_string(),
        platform,
        kind,
        provider,
        payload,
        COMPLETED,
        configured_priority(platform, kind),
        created_at,
        Some(created_at),
    );
}

/// The alerts being played again, with when they were played before: when they end, they are left as they were, in the
/// same place of the history.
static REPLAYED: LazyLock<Mutex<HashMap<String, (Option<i64>, Option<i64>)>>> =
    LazyLock::new(Default::default);

/// Plays an alert again (an explicit action: it doesn't depend on "Activada"). It is the same one, not a copy: it goes
/// back to the queue and then to the history.
pub fn replay(id: &str) -> Option<String> {
    let alert = repository::get(id)?;
    // Already in the queue or playing
    if alert.status != COMPLETED {
        return Some(alert.id);
    }
    let times = (alert.started_at, alert.finished_at);
    REPLAYED.lock().unwrap().insert(alert.id.clone(), times);
    if !repository::queue_again(id) {
        REPLAYED.lock().unwrap().remove(id);
        return None;
    }
    notify_changed();
    Some(alert.id)
}

/// An alert has ended, or it couldn't be shown.
fn complete(id: &str) {
    let replayed = REPLAYED.lock().unwrap().remove(id);
    match replayed {
        Some((started_at, finished_at)) => repository::restore(id, started_at, finished_at),
        None => repository::set_completed(id),
    }
}

pub fn cancel(id: &str) -> bool {
    let Some(alert) = repository::get(id).filter(|a| a.status == PENDING) else {
        return false;
    };
    let resolved = if is_test_provider(&alert.provider) {
        repository::remove_pending(id)
    } else if REPLAYED.lock().unwrap().contains_key(id) {
        complete(id);
        true
    } else {
        repository::complete_pending(id)
    };
    if resolved {
        notify_changed();
    }
    resolved
}

// ── Engine ───────────────────────────────────────────────────────────────────────────────────────────────────────────

static AUDIO: LazyLock<Mutex<HashMap<String, oneshot::Sender<()>>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));

/// The overlay finished playing the audio of an alert.
pub fn audio_ended(id: &str) {
    if let Some(sender) = AUDIO.lock().unwrap().remove(id) {
        let _ = sender.send(());
    }
}

async fn play(id: &str) {
    let Some(alert) = repository::get(id) else {
        return;
    };
    let view = match build_view(&alert) {
        Ok(view) => view,
        Err(e) => {
            // If it can't be shown, it is finished, so it doesn't block the queue
            tracing::error!(
                "[AlertEngine] No se pudo preparar la alerta {}: {e}",
                alert.id
            );
            complete(&alert.id);
            return;
        }
    };
    repository::set_playing(&alert.id);
    ws::broadcast(msg::ALERTS_UPDATED, json!({}));
    let (sender, receiver) = oneshot::channel();
    AUDIO.lock().unwrap().insert(alert.id.clone(), sender);
    let duration = view
        .get("duration")
        .and_then(Value::as_f64)
        .filter(|d| d.is_finite() && *d > 0.0)
        .unwrap_or(0.0);
    ws::broadcast(msg::ALERT_SHOW, view);
    let audio = async {
        let _ = tokio::time::timeout(AUDIO_TIMEOUT, receiver).await;
        AUDIO.lock().unwrap().remove(&alert.id);
    };
    tokio::join!(
        tokio::time::sleep(Duration::from_secs_f64(duration / 1000.0)),
        audio
    );
    if is_test_provider(&alert.provider) {
        repository::remove(&alert.id);
    } else {
        complete(&alert.id);
    }
    ws::broadcast(msg::ALERTS_UPDATED, json!({}));
    ws::broadcast(msg::ALERT_END, json!({ "id": alert.id }));
}

/// The seconds of the setting (0 if missing or not a number).
fn auto_resume_seconds() -> i64 {
    settings::get(settings::ALERTS_AUTO_RESUME_SECONDS)
        .and_then(|value| value.trim().parse::<i64>().ok())
        .unwrap_or(0)
        .max(0)
}

/// When the stream started on the platform that started first, of the connected ones (Twitch and Kick; YouTube isn't
/// asked, each request spends its quota).
async fn stream_started_at() -> Option<i64> {
    let (twitch, kick) = tokio::join!(twitch::stream_started_at(), kick::stream_started_at());
    [twitch, kick]
        .into_iter()
        .filter_map(|started| started.ok().flatten())
        .min()
}

// ── Scheduler ────────────────────────────────────────────────────────────────────────────────────────────────────────

pub struct Scheduler {
    running: AtomicBool,
    paused: AtomicBool,
    /// Until when the queue waits after being resumed.
    waiting: Mutex<Option<Instant>>,
    wake: Notify,
}

pub static SCHEDULER: Scheduler = Scheduler {
    running: AtomicBool::new(false),
    paused: AtomicBool::new(true),
    waiting: Mutex::new(None),
    wake: Notify::const_new(),
};

impl Scheduler {
    /// Starts paused: the queue is resumed from the panel.
    pub fn initialize(&'static self) {
        if self.running.swap(true, Ordering::SeqCst) {
            return;
        }
        self.paused.store(true, Ordering::SeqCst);
        repository::reset_playing();
        tracing::info!("AlertScheduler iniciado (alertas pausadas).");
        tokio::spawn(self.run());
        tokio::spawn(self.auto_resume());
    }

    pub fn shutdown(&self) {
        self.running.store(false, Ordering::SeqCst);
        self.notify();
        tracing::info!("AlertScheduler cerrado.");
    }

    pub fn pause(&self) {
        self.paused.store(true, Ordering::SeqCst);
    }

    pub fn resume(&self) {
        // Before, so the queue never sees it resumed without the wait
        if self.is_paused() {
            *self.waiting.lock().unwrap() = Some(Instant::now() + RESUME_DELAY);
        }
        self.paused.store(false, Ordering::SeqCst);
        self.notify();
    }

    pub fn is_paused(&self) -> bool {
        self.paused.load(Ordering::SeqCst)
    }

    /// A new alert, the queue resumed or the overlay connected.
    pub fn notify(&self) {
        self.wake.notify_one();
    }

    /// What is left to wait since it was resumed.
    fn resume_wait(&self) -> Duration {
        self.waiting
            .lock()
            .unwrap()
            .map_or(Duration::ZERO, |until| {
                until.saturating_duration_since(Instant::now())
            })
    }

    async fn run(&'static self) {
        while self.running.load(Ordering::SeqCst) {
            let wait = self.resume_wait();
            if !wait.is_zero() {
                // It looks again afterwards: it may have been paused meanwhile
                tokio::time::sleep(wait).await;
                continue;
            }
            // After playing an alert, it checks again right away in case there are more
            if self.tick().await {
                continue;
            }
            let _ = tokio::time::timeout(FALLBACK_INTERVAL, self.wake.notified()).await;
        }
    }

    /// Resumes the alerts once the configured seconds have passed since the stream started on any platform (the earliest
    /// of Twitch and Kick). Only once per stream: if they are paused again during it, they stay paused.
    async fn auto_resume(&'static self) {
        let mut handled: Option<i64> = None;
        while self.running.load(Ordering::SeqCst) {
            tokio::time::sleep(AUTO_RESUME_INTERVAL).await;
            let seconds = auto_resume_seconds();
            if seconds == 0 {
                continue;
            }
            let Some(started) = stream_started_at().await else {
                handled = None;
                continue;
            };
            if handled == Some(started) || db::now_ms() < started + seconds * 1000 {
                continue;
            }
            handled = Some(started);
            if self.is_paused() && self.running.load(Ordering::SeqCst) {
                tracing::info!("Alertas reanudadas: {seconds} s desde que empezó el directo.");
                self.resume();
                ws::broadcast_scheduler_status();
            }
        }
    }

    async fn tick(&self) -> bool {
        if self.is_paused() || !ws::has_alert_overlay_client() || repository::playing().is_some() {
            return false;
        }
        let Some(next) = repository::next_pending() else {
            return false;
        };
        play(&next.id).await;
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_replayed_alert_is_the_same_one() {
        db::init_test();
        let user = json!({ "user": { "displayName": "Pepe" } });
        create_past("twitch", "follow", "StreamElements", user, 1000);
        let id = repository::history(1, 10)[0].id.clone();
        for cancelled in [false, true] {
            assert_eq!(replay(&id), Some(id.clone()));
            // Twice in a row: it is already in the queue
            assert_eq!(replay(&id), Some(id.clone()));
            assert_eq!(repository::pending().len(), 1);
            if cancelled {
                assert!(cancel(&id));
            } else {
                repository::set_playing(&id);
                complete(&id);
            }
            let history = repository::history(1, 10);
            assert_eq!(history.len(), 1);
            assert_eq!(history[0].started_at, None);
            assert_eq!(history[0].finished_at, Some(1000));
            assert!(repository::pending().is_empty());
        }
        assert_eq!(replay("other"), None);
    }

    #[test]
    fn the_queue_waits_after_resuming() {
        let scheduler = Scheduler {
            running: AtomicBool::new(true),
            paused: AtomicBool::new(true),
            waiting: Mutex::new(None),
            wake: Notify::const_new(),
        };
        assert!(scheduler.resume_wait().is_zero());
        scheduler.resume();
        let wait = scheduler.resume_wait();
        assert!(wait > RESUME_DELAY / 2 && wait <= RESUME_DELAY);
        // Already resumed: it doesn't start again
        *scheduler.waiting.lock().unwrap() = None;
        scheduler.resume();
        assert!(scheduler.resume_wait().is_zero());
    }

    #[test]
    fn template() {
        let context = json!({ "user": { "displayName": "Pepe" }, "months": 3 })
            .as_object()
            .cloned()
            .unwrap();
        assert_eq!(
            render(&json!("¡{user} lleva { months } meses!{x}"), &context),
            "¡Pepe lleva 3 meses!"
        );
        assert_eq!(render(&json!("{a\n}"), &context), "{a\n}");
    }

    #[test]
    fn the_rewards_without_an_alert() {
        let general = json!({ "id": "default", "mutedRewards": ["r1"] });
        assert!(is_muted(&general, &json!({ "rewardId": "r1" })));
        assert!(!is_muted(&general, &json!({ "rewardId": "r2" })));
        assert!(!is_muted(&general, &json!({ "bits": 100 })));
        assert!(!is_muted(&json!({}), &json!({ "rewardId": "r1" })));
    }

    #[test]
    fn variants() {
        let default = json!({ "id": "default", "threshold": 0 });
        let variants = vec![
            json!({ "id": "a", "threshold": 5 }),
            json!({ "id": "b", "threshold": 10, "conditions": { "tier": "2" } }),
        ];
        assert_eq!(
            resolve_variant(&default, &variants, 3.0, None)["id"],
            "default"
        );
        assert_eq!(resolve_variant(&default, &variants, 7.0, None)["id"], "a");
        assert_eq!(
            resolve_variant(&default, &variants, 12.0, Some(("tier", "2".into())))["id"],
            "b"
        );
        assert_eq!(
            resolve_variant(&default, &variants, 12.0, Some(("tier", "1".into())))["id"],
            "a"
        );
    }
}
