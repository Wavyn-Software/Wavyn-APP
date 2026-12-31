//! The settings table: key → text value (the overlays keep their JSON there).

use rusqlite::{OptionalExtension, params};
use serde::Serialize;

use super::db;

/// The default values (shared/settings/defaults.json), inserted when missing.
const DEFAULTS: &str = include_str!("../../../shared/settings/defaults.json");
/// The texts of the alerts in English: what they start with when the app is installed in English.
const ENGLISH_DEFAULTS: &str = include_str!("../../../shared/settings/defaults.en.json");

/// The default values, with the texts in the language of the user.
pub fn defaults() -> serde_json::Map<String, serde_json::Value> {
    let mut defaults: serde_json::Map<String, serde_json::Value> =
        serde_json::from_str(DEFAULTS).unwrap_or_default();
    if crate::i18n::language() == "en" {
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
