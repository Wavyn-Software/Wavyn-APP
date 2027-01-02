//! The settings table: key → text value (the overlays keep their JSON there).

use rusqlite::{OptionalExtension, params};
use serde::Serialize;

use super::db;

/// The default values (shared/settings/defaults.json), inserted when missing.
const DEFAULTS: &str = include_str!("../../../shared/settings/defaults.json");
/// The texts of the alerts in English: what they start with when the app is installed in English.
const ENGLISH_DEFAULTS: &str = include_str!("../../../shared/settings/defaults.en.json");

/// Texts that were the default ones in other versions, by the end of their key.
const OLD_DEFAULTS: [(&str, &str); 3] = [
    (
        ".kick.subscribe-gifted.subtitle",
        "¡{user} ha regalado {count} suscripción[|es]!",
    ),
    (".redemption.title", "¡Puntos canjeados!"),
    (".redemption.subtitle", "{user} ha canjeado {reward}"),
];

/// The default values, with the texts in the language of the user.
pub fn defaults() -> serde_json::Map<String, serde_json::Value> {
    defaults_in(crate::i18n::language())
}

fn defaults_in(language: &str) -> serde_json::Map<String, serde_json::Value> {
    let mut defaults: serde_json::Map<String, serde_json::Value> =
        serde_json::from_str(DEFAULTS).unwrap_or_default();
    if language == "en" {
        defaults.extend(
            serde_json::from_str::<serde_json::Map<String, serde_json::Value>>(ENGLISH_DEFAULTS)
                .unwrap_or_default(),
        );
    }
    defaults
}

pub const AUTO_START: &str = "application.auto_start";
/// The language, for the page: the one that counts is the one of the registry (i18n.rs).
pub const LANGUAGE: &str = "application.language";
pub const AUTO_OPEN_BROWSER: &str = "application.auto_open_browser";
/// Downloads the new versions as soon as they are announced; installing them is still up to the user.
pub const AUTO_DOWNLOAD_UPDATES: &str = "application.auto_download_updates";
/// Downloads and installs the new version, if there is one, when the app starts.
pub const UPDATE_ON_START: &str = "application.update_on_start";
/// The history of moderation also goes to server-backend, for the moderators (Wavyn - Moderation).
pub const SHARE_MODERATION_LOG: &str = "application.share_moderation_log";
/// Seconds of stream after which the paused alerts start playing by themselves; 0 (the default), never.
pub const ALERTS_AUTO_RESUME_SECONDS: &str = "alerts.autoResumeSeconds";
pub const RECOVERY_MONTHS: &str = "streamelements.recovery_months";

#[derive(Serialize)]
pub struct Setting {
    pub key: String,
    pub value: String,
}

/// `streamelements.<platform>.<field>`.
pub fn se_key(platform: &str, field: &str) -> String {
    format!("streamelements.{platform}.{field}")
}

pub fn initialize_defaults() -> rusqlite::Result<()> {
    let defaults = defaults();
    let now = db::now_ms();
    db::with_mut(|db| {
        let transaction = db.transaction()?;
        {
            let mut insert = transaction.prepare_cached(
                "INSERT OR IGNORE INTO settings (key, value, type, category, updated_at) VALUES (?, ?, 'string', 'general', ?)",
            )?;
            for (key, value) in &defaults {
                let value = match value {
                    serde_json::Value::String(text) => text.clone(),
                    other => other.to_string(),
                };
                insert.execute(params![key, value, now])?;
            }
        }
        transaction.commit()
    })
}

type Texts = serde_json::Map<String, serde_json::Value>;

/// The default text of `key` in the language `to`, if `text` is the one of another language: nobody has changed it.
fn translated<'a>(key: &str, text: &str, from: &[Texts], to: &'a Texts) -> Option<&'a str> {
    let new = to.get(key)?.as_str()?;
    let untouched = from
        .iter()
        .any(|texts| texts.get(key).and_then(|value| value.as_str()) == Some(text))
        || OLD_DEFAULTS
            .iter()
            .any(|(end, old)| key.ends_with(end) && *old == text);
    (untouched && new != text).then_some(new)
}

/// The value of a setting with the default texts of the alerts in the language `to`, or None if nothing changes. They are
/// in `streamelements.<platform>.<type>.title` and `.subtitle`, and in the variants of `.data`.
fn localized(key: &str, value: &str, from: &[Texts], to: &Texts) -> Option<String> {
    let Some(alert) = key
        .strip_suffix(".data")
        .filter(|alert| alert.starts_with("streamelements."))
    else {
        return translated(key, value, from, to).map(str::to_string);
    };
    let mut data: serde_json::Value = serde_json::from_str(value).ok()?;
    let mut changed = false;
    let mut localize = |variant: &mut serde_json::Value| {
        for field in ["title", "subtitle"] {
            let new = variant
                .get(field)
                .and_then(|text| text.as_str())
                .and_then(|text| translated(&format!("{alert}.{field}"), text, from, to));
            if let Some(new) = new {
                variant[field] = new.into();
                changed = true;
            }
        }
    };
    if let Some(variant) = data.get_mut("default") {
        localize(variant);
    }
    for variant in data
        .get_mut("variants")
        .and_then(|variants| variants.as_array_mut())
        .into_iter()
        .flatten()
    {
        localize(variant);
    }
    changed.then(|| data.to_string())
}

/// The texts of the alerts that are still the default ones, in the current language: they are stored, so they don't
/// change with it by themselves. The ones written by the user are left as they are.
pub fn localize_defaults() {
    let from = ["es", "en"].map(defaults_in);
    let to = defaults();
    for Setting { key, value } in all() {
        if let Some(new) = localized(&key, &value, &from, &to) {
            set_logged(&key, &new);
        }
    }
    super::timers::localize_names();
}

pub fn all() -> Vec<Setting> {
    db::with(|db| {
        let mut statement = db.prepare_cached("SELECT key, value FROM settings ORDER BY key")?;
        let rows = statement.query_map([], |row| {
            Ok(Setting {
                key: row.get(0)?,
                value: row.get(1)?,
            })
        })?;
        rows.collect()
    })
    .unwrap_or_else(|e| {
        tracing::error!("[Settings] {e}");
        Vec::new()
    })
}

pub fn get(key: &str) -> Option<String> {
    db::with(|db| {
        db.prepare_cached("SELECT value FROM settings WHERE key = ?")?
            .query_row([key], |row| row.get(0))
            .optional()
    })
    .unwrap_or_else(|e| {
        tracing::error!("[Settings] {e}");
        None
    })
}

/// The value, or None when missing or empty.
pub fn get_non_empty(key: &str) -> Option<String> {
    get(key).filter(|value| !value.is_empty())
}

pub fn set(key: &str, value: &str) -> rusqlite::Result<()> {
    db::with(|db| {
        db.prepare_cached(
            "INSERT INTO settings (key, value, type, category, updated_at) VALUES (?, ?, 'string', 'general', ?)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value, type = excluded.type, category = excluded.category,
             updated_at = excluded.updated_at",
        )?
        .execute(params![key, value, db::now_ms()])?;
        Ok(())
    })
}

pub fn set_logged(key: &str, value: &str) {
    if let Err(e) = set(key, value) {
        tracing::error!("[Settings] No se pudo guardar {key}: {e}");
    }
}

pub fn remove(key: &str) {
    if let Err(e) = db::with(|db| {
        db.prepare_cached("DELETE FROM settings WHERE key = ?")?
            .execute([key])
    }) {
        tracing::error!("[Settings] No se pudo borrar {key}: {e}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_default_texts_follow_the_language() {
        let from = ["es", "en"].map(defaults_in);
        let [es, en] = &from;
        let key = "streamelements.kick.subscribe-gifted.subtitle";
        let text = |texts: &Texts| texts[key].as_str().unwrap().to_string();

        assert_eq!(localized(key, &text(es), &from, en), Some(text(en)));
        assert_eq!(localized(key, &text(en), &from, es), Some(text(es)));
        assert_eq!(localized(key, &text(es), &from, es), None);
        assert_eq!(localized(key, "¡Gracias, {user}!", &from, en), None);
        // The one of other versions, with a mistake
        for texts in [es, en] {
            assert_eq!(
                localized(key, OLD_DEFAULTS[0].1, &from, texts),
                Some(text(texts))
            );
        }

        let data = serde_json::json!({
            "default": { "id": "default", "title": "Mine", "subtitle": text(es) },
            "variants": [{ "id": "a", "subtitle": text(es) }, { "id": "b", "subtitle": "Mine" }]
        });
        let key = "streamelements.kick.subscribe-gifted.data";
        let new = localized(key, &data.to_string(), &from, en).unwrap();
        let new: serde_json::Value = serde_json::from_str(&new).unwrap();
        assert_eq!(new["default"]["title"], "Mine");
        assert_eq!(new["default"]["subtitle"], text(en));
        assert_eq!(new["variants"][0]["subtitle"], text(en));
        assert_eq!(new["variants"][1]["subtitle"], "Mine");
        assert_eq!(localized(key, &data.to_string(), &from, es), None);
    }
}
