//! The card of a user of the chat (Multi Chat): since when they follow the channel, what they have written since Wavyn
//! started and the moderation actions on them, which are kept in the database. Also the history of the moderation of
//! the channel (the panel of moderation): the actions on users, the modes of the chat and the shield mode.

use serde_json::{Map, Value, json};

use super::{KICK, TWITCH, chat, chat_cache, db, js, msg, shared_log, streamelements, twitch, ws};

/// How long the moderation actions are kept.
const KEEP_MS: i64 = 365 * 86_400_000;
const MAX_SANCTIONS: usize = 50;

/// A moderation action on a user.
pub struct Sanction<'a> {
    /// The same one is only saved once.
    pub id: String,
    pub platform: &'a str,
    pub action: &'a str,
    /// Empty in the actions on the whole chat (its modes, the shield mode).
    pub user_id: String,
    pub user_name: Option<String>,
    pub moderator: Option<String>,
    pub seconds: Option<i64>,
    /// The reason or the deleted message.
    pub detail: Option<String>,
    /// The id of the deleted message: Wavyn - Moderation identifies the action with it (shared_log.rs).
    pub reference: Option<String>,
}

pub fn record(sanction: Sanction) {
    let now = db::now_ms();
    let saved = db::with(|db| {
        db.execute(
            "DELETE FROM moderation_log WHERE created_at < ?1",
            [now - KEEP_MS],
        )?;
        db.prepare_cached(
            "INSERT OR IGNORE INTO moderation_log
                (id, platform, action, user_id, user_name, moderator, seconds, detail, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        )?
        .execute(rusqlite::params![
            sanction.id,
            sanction.platform,
            sanction.action,
            sanction.user_id,
            sanction.user_name,
            sanction.moderator,
            sanction.seconds,
            sanction.detail.as_deref().filter(|d| !d.trim().is_empty()),
            now,
        ])
    });
    match saved {
        Ok(0) => {}
        Ok(_) => {
            shared_log::push(&sanction, now);
            ws::broadcast(msg::MODERATION_LOG_UPDATED, json!({}));
        }
        Err(e) => tracing::error!("[Viewer] No se pudo guardar la acción de moderación: {e}"),
    }
}

/// An action done from Wavyn, by the owner of the account.
pub fn record_own(
    platform: &str,
    action: &str,
    user_id: &str,
    seconds: Option<i64>,
    detail: Option<&str>,
) {
    // Twitch notifies every action, also the ones done from here
    if platform == TWITCH && twitch::receives_moderation() {
        return;
    }
    save_own(platform, action, user_id, seconds, detail);
}

/// A ban or a timeout notified by Kick. The ones done from Wavyn are already saved: the same action on the same user in
/// the last minute isn't saved twice.
pub fn record_kick_ban(sanction: Sanction) {
    let recent = db::with(|db| {
        db.prepare_cached(
            "SELECT COUNT(*) FROM moderation_log
             WHERE platform = ?1 AND action = ?2 AND user_id = ?3 AND created_at > ?4",
        )?
        .query_row(
            rusqlite::params![
                sanction.platform,
                sanction.action,
                sanction.user_id,
                db::now_ms() - 60_000
            ],
            |row| row.get::<_, i64>(0),
        )
    });
    if matches!(recent, Ok(count) if count > 0) {
        return;
    }
    record(sanction);
}

/// A message held by AutoMod, approved or rejected: Twitch doesn't notify it with the rest of the actions.
pub fn record_automod(action: &str, user_id: &str, user_name: Option<&str>, message: Option<&str>) {
    record(Sanction {
        user_name: user_name.map(String::from),
        ..own(TWITCH, action, user_id, None, message)
    });
}

/// A mode of the chat of Twitch changed from Wavyn, when Twitch doesn't notify it (without channel.moderate).
pub fn record_own_mode(action: &str, seconds: Option<i64>) {
    if !twitch::receives_moderation() {
        record(own(TWITCH, action, "", seconds, None));
    }
}

fn save_own(
    platform: &str,
    action: &str,
    user_id: &str,
    seconds: Option<i64>,
    detail: Option<&str>,
) {
    record(own(platform, action, user_id, seconds, detail));
}

/// An action done from Wavyn: by the account connected, on a user whose name is the one of their messages.
fn own<'a>(
    platform: &'a str,
    action: &'a str,
    user_id: &str,
    seconds: Option<i64>,
    detail: Option<&str>,
) -> Sanction<'a> {
    Sanction {
        id: format!("{platform}-{action}-{user_id}-{}", db::now_ms()),
        platform,
        action,
        user_id: user_id.to_string(),
        user_name: chat_cache::name_of(platform, user_id),
        moderator: streamelements::user(platform)
            .get("displayName")
            .and_then(Value::as_str)
            .map(String::from),
        seconds,
        detail: detail.map(String::from),
        reference: None,
    }
}

/// A message deleted from Wavyn: its author and its text are the ones of the chat.
pub fn record_deleted(platform: &str, message_id: &str) {
    if let Some((user_id, text)) = chat_cache::author_of(platform, message_id) {
        record_own(platform, "delete", &user_id, None, Some(&text));
    }
}

/// The kinds of action of the filters of the history (MODERATION_ACTIONS of shared/ModerationLog.ts of Wavyn-Core).
const SANCTIONS: &[&str] = &[
    "ban",
    "timeout",
    "unban",
    "untimeout",
    "warn",
    "approve_unban_request",
    "deny_unban_request",
];
const MESSAGES: &[&str] = &["delete", "clear", "automod_allow", "automod_deny"];
/// The settings of the channel: the modes of the chat, its terms, its moderators and VIPs, the raids.
const CHANNEL: &[&str] = &[
    "emoteonly",
    "emoteonlyoff",
    "followers",
    "followersoff",
    "slow",
    "slowoff",
    "subscribers",
    "subscribersoff",
    "uniquechat",
    "uniquechatoff",
    "shield",
    "shieldoff",
    "add_blocked_term",
    "remove_blocked_term",
    "add_permitted_term",
    "remove_permitted_term",
    "mod",
    "unmod",
    "vip",
    "unvip",
    "raid",
    "unraid",
];

/// The actions of a filter of the history (sanctions, messages, channel): any other one, all of them.
fn actions_of(kind: &str) -> Option<&'static [&'static str]> {
    match kind {
        "sanctions" => Some(SANCTIONS),
        "messages" => Some(MESSAGES),
        "channel" => Some(CHANNEL),
        _ => None,
    }
}

/// A page of the history of moderation of the channel, the newest first: of a platform and a kind of action, if given.
pub fn log(platform: Option<&str>, kind: &str, page: i64, page_size: i64) -> Value {
    let page = page.max(1);
    let page_size = page_size.clamp(1, 100);
    let mut conditions = Vec::new();
    let mut params: Vec<String> = Vec::new();
    if let Some(platform) = platform {
        conditions.push("platform = ?".to_string());
        params.push(platform.to_string());
    }
    if let Some(actions) = actions_of(kind) {
        conditions.push(format!(
            "action IN ({})",
            vec!["?"; actions.len()].join(", ")
        ));
        params.extend(actions.iter().map(|a| a.to_string()));
    }
    let filter = if conditions.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", conditions.join(" AND "))
    };
    let result = db::with(|db| {
        let total: i64 = db.query_row(
            &format!("SELECT COUNT(*) FROM moderation_log {filter}"),
            rusqlite::params_from_iter(params.iter()),
            |row| row.get(0),
        )?;
        let mut statement = db.prepare(&format!(
            "SELECT id, platform, action, user_id, user_name, moderator, seconds, detail, created_at
             FROM moderation_log {filter} ORDER BY created_at DESC LIMIT {page_size} OFFSET {}",
            (page - 1) * page_size
        ))?;
        let items = statement
            .query_map(rusqlite::params_from_iter(params.iter()), |row| {
                Ok(js::compact(json!({
                    "id": row.get::<_, String>(0)?,
                    "platform": row.get::<_, String>(1)?,
                    "action": row.get::<_, String>(2)?,
                    "userId": row.get::<_, String>(3)?,
                    "userName": row.get::<_, Option<String>>(4)?,
                    "moderator": row.get::<_, Option<String>>(5)?,
                    "seconds": row.get::<_, Option<i64>>(6)?,
                    "detail": row.get::<_, Option<String>>(7)?,
                    "at": row.get::<_, i64>(8)?,
                })))
            })?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok((total, items))
    });
    let (total, items) = result.unwrap_or_else(|e| {
        tracing::error!("[Viewer] No se pudo leer el historial de moderación: {e}");
        (0, Vec::new())
    });
    json!({
        "items": items,
        "page": page,
        "pageSize": page_size,
        "total": total,
        "totalPages": ((total + page_size - 1) / page_size).max(1),
    })
}

fn sanctions(platform: &str, user_id: &str) -> rusqlite::Result<Vec<Value>> {
    db::with(|db| {
        db.prepare_cached(
            "SELECT id, action, created_at, moderator, seconds, detail FROM moderation_log
             WHERE platform = ?1 AND user_id = ?2 ORDER BY created_at DESC LIMIT ?3",
        )?
        .query_map(
            rusqlite::params![platform, user_id, MAX_SANCTIONS as i64],
            |row| {
                Ok(js::compact(json!({
                    "id": row.get::<_, String>(0)?,
                    "action": row.get::<_, String>(1)?,
                    "at": row.get::<_, i64>(2)?,
                    "moderator": row.get::<_, Option<String>>(3)?,
                    "seconds": row.get::<_, Option<i64>>(4)?,
                    "detail": row.get::<_, Option<String>>(5)?,
                })))
            },
        )?
        .collect()
    })
}

/// What Kick says of a user in the channel of the streamer. The API of its web isn't documented: what doesn't come isn't
/// shown.
fn parse_kick_member(member: &Value) -> Map<String, Value> {
    let mut info = Map::new();
    if let Some(avatar) = member
        .get("profile_pic")
        .and_then(Value::as_str)
        .filter(|a| !a.is_empty())
    {
        info.insert("avatarUrl".into(), json!(avatar));
    }
    match member.get("following_since") {
        // They don't follow the channel
        Some(Value::Null) => {
            info.insert("followedAt".into(), Value::Null);
        }
        Some(since) => {
            if let Some(at) = since.as_str().and_then(js::parse_date) {
                info.insert("followedAt".into(), json!(at));
            }
        }
        None => {}
    }
    if let Some(months) = member
        .get("subscribed_for")
        .and_then(Value::as_i64)
        .filter(|m| *m > 0)
    {
        info.insert("subscribedMonths".into(), json!(months));
    }
    info
}

/// The card of the streamer, from their channel in the web of Kick.
fn parse_kick_channel(channel: &Value) -> Map<String, Value> {
    let mut info = Map::new();
    if let Some(avatar) = channel
        .pointer("/user/profile_pic")
        .and_then(Value::as_str)
        .filter(|a| !a.is_empty())
    {
        info.insert("avatarUrl".into(), json!(avatar));
    }
    if let Some(followers) = channel.get("followers_count").and_then(Value::as_i64) {
        info.insert("followers".into(), json!(followers));
    }
    info
}

async fn platform_info(
    platform: &str,
    user_id: &str,
    username: &str,
) -> anyhow::Result<Map<String, Value>> {
    match platform {
        TWITCH => twitch::viewer(user_id).await,
        KICK => {
            let channel = js::string_or(streamelements::user(KICK).get("login"), "");
            if channel.is_empty() || username.is_empty() {
                return Ok(Map::new());
            }
            // Nobody can follow their own channel: its followers instead
            if channel.eq_ignore_ascii_case(username) {
                return Ok(parse_kick_channel(&chat::kick_channel(&channel).await?));
            }
            Ok(parse_kick_member(
                &chat::kick_member(&channel, username).await?,
            ))
        }
        _ => Ok(Map::new()),
    }
}

/// Everything of the card. If the platform doesn't answer, what Wavyn knows is shown all the same.
pub async fn card(platform: &str, user_id: &str, username: &str) -> Value {
    let mut card = platform_info(platform, user_id, username)
        .await
        .unwrap_or_else(|e| {
            tracing::warn!("[Viewer] No se pudieron cargar los datos del usuario: {e:#}");
            Map::new()
        });
    let sanctions = sanctions(platform, user_id).unwrap_or_else(|e| {
        tracing::error!("[Viewer] No se pudieron leer las sanciones: {e}");
        Vec::new()
    });
    card.insert("sanctions".into(), json!(sanctions));
    card.insert(
        "messages".into(),
        json!(chat_cache::messages_of(platform, user_id)),
    );
    Value::Object(card)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn kick_member() {
        let info = parse_kick_member(&json!({
            "following_since": "2023-05-01T10:00:00Z",
            "subscribed_for": 4,
            "profile_pic": null,
        }));
        assert_eq!(info.get("followedAt"), Some(&json!(1_682_935_200_000_i64)));
        assert_eq!(info.get("subscribedMonths"), Some(&json!(4)));
        assert!(!info.contains_key("avatarUrl"));

        let stranger = parse_kick_member(&json!({ "following_since": null, "subscribed_for": 0 }));
        assert_eq!(stranger.get("followedAt"), Some(&Value::Null));
        assert!(!stranger.contains_key("subscribedMonths"));

        // Without the field it isn't known
        assert!(parse_kick_member(&json!({})).is_empty());
    }

    #[test]
    fn kick_channel() {
        let info = parse_kick_channel(
            &json!({ "followers_count": 12, "user": { "profile_pic": "https://a.b/c.webp" } }),
        );
        assert_eq!(info.get("followers"), Some(&json!(12)));
        assert_eq!(info.get("avatarUrl"), Some(&json!("https://a.b/c.webp")));
        assert!(!info.contains_key("followedAt"));
        assert!(parse_kick_channel(&json!({})).is_empty());
    }
}
