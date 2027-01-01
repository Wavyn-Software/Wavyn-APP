//! The chat messages of StreamElements (channel.chat.message) of each platform turned into the ChatMessage of the
//! overlays: badges, emotes and the source channel are resolved in parallel, but the messages are sent in the order they
//! arrived.

use crate::i18n::tr_count;
use std::collections::HashMap;
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};

use serde_json::{Value, json};
use tokio::sync::mpsc;

use super::cache::AsyncCache;
use super::{KICK, TWITCH, WEB, YOUTUBE, chat_cache, db, http, js, msg, streamelements, tts, ws};

type Pending = tokio::task::JoinHandle<Option<Value>>;

/// The messages being processed, in order of arrival: one task sends them as they finish, in that order.
static QUEUE: LazyLock<mpsc::UnboundedSender<Pending>> = LazyLock::new(|| {
    let (sender, mut receiver) = mpsc::unbounded_channel::<Pending>();
    tokio::spawn(async move {
        while let Some(next) = receiver.recv().await {
            if let Ok(Some(message)) = next.await
                && !is_known(&message)
            {
                tts::from_chat(&message);
                publish(message);
            }
        }
    });
    sender
});

/// If a message has already been in the chat (also if it was deleted).
fn is_known(message: &Value) -> bool {
    let text = |key: &str| message.get(key).and_then(Value::as_str);
    match (text("platform"), text("id")) {
        (Some(platform), Some(id)) => chat_cache::author_of(platform, id).is_some(),
        _ => false,
    }
}

pub fn process(platform: &'static str, data: Value) {
    let task = tokio::spawn(async move {
        let message = match platform {
            TWITCH => twitch(&data).await,
            KICK => kick(&data).await,
            YOUTUBE => youtube(&data).await,
            _ => None,
        };
        if message.is_none() && platform != YOUTUBE {
            tracing::error!(
                "[StreamElementsChatProcessor] Error procesando mensaje de {platform}."
            );
        }
        message
    });
    let _ = QUEUE.send(task);
}

fn text(value: &Value, key: &str) -> Option<String> {
    match value.get(key) {
        None | Some(Value::Null) => None,
        Some(v) => Some(js::string(v)),
    }
}

async fn get_json(url: &str) -> anyhow::Result<Value> {
    let response = http()
        .get(url)
        .timeout(Duration::from_secs(15))
        .send()
        .await?;
    if !response.status().is_success() {
        anyhow::bail!("HTTP {}", response.status().as_u16());
    }
    Ok(response.json().await?)
}

fn encode(text: &str) -> String {
    percent_encoding::utf8_percent_encode(text, percent_encoding::NON_ALPHANUMERIC).to_string()
}

// ── Twitch ───────────────────────────────────────────────────────────────────────────────────────────────────────────

const TWITCH_BADGES: &str = "https://api.ivr.fi/v2/twitch/badges";
const TWITCH_USERS: &str = "https://api.ivr.fi/v2/twitch/user";
const TWITCH_EMOTES: &str = "https://static-cdn.jtvnw.net/emoticons/v2";

/// `set_id:id` → the image of the badge (global ones under "global", channel ones by its id).
static TWITCH_BADGE_SETS: AsyncCache<Option<std::sync::Arc<HashMap<String, String>>>> =
    AsyncCache::new(Option::is_some);
static TWITCH_PROFILE_IMAGES: AsyncCache<Option<String>> = AsyncCache::new(Option::is_some);

async fn load_twitch_badges(key: String) -> Option<std::sync::Arc<HashMap<String, String>>> {
    let url = if key == "global" {
        format!("{TWITCH_BADGES}/global")
    } else {
        format!("{TWITCH_BADGES}/channel?id={}", encode(&key))
    };
    match get_json(&url).await {
        Ok(Value::Array(sets)) => {
            let mut badges = HashMap::new();
            for set in sets {
                let set_id = js::string_or(set.get("set_id"), "");
                for version in set
                    .get("versions")
                    .and_then(Value::as_array)
                    .into_iter()
                    .flatten()
                {
                    if let Some(image) = version.get("image_url_2x").and_then(Value::as_str) {
                        badges.insert(
                            format!("{set_id}:{}", js::string_or(version.get("id"), "")),
                            image.to_string(),
                        );
                    }
                }
            }
            Some(std::sync::Arc::new(badges))
        }
        Ok(_) => None,
        Err(e) => {
            tracing::error!("[TwitchBadgeService] Failed to load {key} badges: {e}");
            None
        }
    }
}

pub async fn twitch_badges(broadcaster: &str, badges: &[Value]) -> Vec<Value> {
    let (global, channel) = tokio::join!(
        TWITCH_BADGE_SETS.get("global", load_twitch_badges),
        TWITCH_BADGE_SETS.get(broadcaster, load_twitch_badges)
    );
    badges
        .iter()
        .filter_map(|badge| {
            let key = format!("{}:{}", text(badge, "set_id")?, text(badge, "id")?);
            let image = channel
                .as_ref()
                .and_then(|c| c.get(&key))
                .or_else(|| global.as_ref().and_then(|g| g.get(&key)))
                .cloned();
            Some(js::compact(json!({ "id": key, "imageUrl": image })))
        })
        .collect()
}

async fn load_profile_image(id: String) -> Option<String> {
    match get_json(&format!("{TWITCH_USERS}?id={}", encode(&id))).await {
        Ok(data) => data
            .get(0)
            .and_then(|user| user.get("logo"))
            .and_then(Value::as_str)
            .filter(|logo| !logo.is_empty())
            .map(String::from),
        Err(e) => {
            tracing::error!(
                "[TwitchChannelService] No se pudo obtener la foto del canal {id}: {e}"
            );
            None
        }
    }
}

/// How long the chat of Twitch counts as shared since the last message of another channel.
const SHARED_CHAT: Duration = Duration::from_secs(5 * 60);

/// When the last message of another channel arrived.
static LAST_SHARED: Mutex<Option<Instant>> = Mutex::new(None);

/// If the message comes from another channel in a shared chat: Twitch only fills `source_broadcaster_*` in those.
fn is_from_other(data: &Value) -> bool {
    let source = text(data, "source_broadcaster_user_id").filter(|id| !id.is_empty());
    source.is_some() && source != text(data, "broadcaster_user_id")
}

/// The source channel of a message of another channel in a shared chat.
pub async fn twitch_source(data: &Value) -> Option<Value> {
    if !is_from_other(data) {
        return None;
    }
    *LAST_SHARED.lock().unwrap() = Some(Instant::now());
    let id = text(data, "source_broadcaster_user_id")?;
    let login = text(data, "source_broadcaster_user_login");
    let image = TWITCH_PROFILE_IMAGES.get(&id, load_profile_image).await;
    Some(js::compact(json!({
        "id": id,
        "login": login.clone().unwrap_or_default(),
        "displayName": text(data, "source_broadcaster_user_name").or(login).unwrap_or_default(),
        "profileImageUrl": image,
        "own": false,
    })))
}

/// Publishes a message of the chat. During a shared chat the ones of the streamer carry their channel too, the one of
/// each platform.
pub fn publish(mut message: Value) {
    let shared = LAST_SHARED
        .lock()
        .unwrap()
        .is_some_and(|at| at.elapsed() < SHARED_CHAT);
    if shared && message.get("source").is_none_or(Value::is_null) {
        let mut channel = match message.get("platform").and_then(Value::as_str) {
            Some(platform) => streamelements::user(platform),
            None => Value::Null,
        };
        if channel.is_object() {
            channel["own"] = json!(true);
            message["source"] = channel;
        }
    }
    ws::publish(msg::CHAT_MESSAGE, message);
}

async fn twitch(data: &Value) -> Option<Value> {
    let empty = Vec::new();
    let badges = data
        .get("badges")
        .and_then(Value::as_array)
        .unwrap_or(&empty);
    let broadcaster = text(data, "broadcaster_user_id").unwrap_or_else(|| "undefined".into());
    let (resolved, source) = tokio::join!(twitch_badges(&broadcaster, badges), twitch_source(data));
    let fragments: Vec<Value> = data
        .get("message")?
        .get("fragments")?
        .as_array()?
        .iter()
        .flat_map(|fragment| {
            // Cheer20: the bit of its tier and the number
            if let Some(cheer) = super::twitch::cheer_fragments(fragment) {
                return cheer.to_vec();
            }
            let emote = fragment
                .get("emote")
                .and_then(|e| e.get("id"))
                .filter(|id| !id.is_null() && id.as_str() != Some(""));
            vec![match emote {
                Some(id) if fragment.get("type").and_then(Value::as_str) == Some("emote") => {
                    json!({
                        "type": "emote",
                        "text": fragment.get("text"),
                        "imageUrl": format!("{TWITCH_EMOTES}/{}/default/dark/3.0", js::string(id)),
                    })
                }
                _ => js::compact(
                    json!({ "type": fragment.get("type"), "text": fragment.get("text") }),
                ),
            }]
        })
        .collect();
    let mut message = json!({
        "id": data.get("message_id"),
        "platform": TWITCH,
        "user": js::compact(json!({
            "id": js::string_or(data.get("chatter_user_id"), "undefined"),
            "username": data.get("chatter_user_login"),
            "displayName": data.get("chatter_user_name"),
            "color": data.get("color"),
        })),
        "timestamp": db::now_ms(),
        "badges": resolved,
        "isBroadcaster": badges.iter().any(|b| b.get("set_id").and_then(Value::as_str) == Some("broadcaster")),
        "fragments": fragments,
    });
    let bits = data
        .get("cheer")
        .and_then(|c| c.get("bits"))
        .and_then(js::number)
        .unwrap_or(0.0);
    if bits > 0.0 {
        let name = text(data, "chatter_user_name")
            .or_else(|| text(data, "chatter_user_login"))
            .unwrap_or_else(|| "undefined".into());
        message["event"] = json!({
            "kind": "bits",
            "text": tr_count!("app.desktop.notice.bits", bits, name = name),
            "amount": js::json_number(bits),
        });
    }
    if let Some(source) = source {
        message["source"] = source;
    }
    Some(message)
}

// ── Kick ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

const KICK_WEB_API: &str = "https://kick.com/api/v2";
const KICK_EMOTES: &str = "https://files.kick.com/emotes";
const KICK_WEB_EMOTES: &str = "https://kick.com/emotes";
const KICK_BADGE_DATABASE: &str = "https://cpwemotes.co.uk/kick/kickBadges";
/// The local SVGs (public/badges/kick), checked by the URL the browser will use.
const LOCAL_BADGE_PATH: &str = "/badges/kick";

/// Slug of the channel → its id.
static KICK_CHANNELS: AsyncCache<Option<String>> = AsyncCache::new(Option::is_some);
/// `channelId:userId` → the identity of the user in the channel.
static KICK_IDENTITIES: AsyncCache<Option<Value>> = AsyncCache::new(Option::is_some);
/// Id of the badge → the local SVG if the app serves it, Some(None) if it doesn't exist; None (no answer) isn't kept.
static KICK_LOCAL_BADGES: AsyncCache<Option<Option<String>>> = AsyncCache::new(Option::is_some);

/// What the web of Kick says of a channel.
pub async fn kick_channel(channel: &str) -> anyhow::Result<Value> {
    get_json(&format!("{KICK_WEB_API}/channels/{}", encode(channel))).await
}

/// What the web of Kick says of a user in a channel.
pub async fn kick_member(channel: &str, username: &str) -> anyhow::Result<Value> {
    get_json(&format!(
        "{KICK_WEB_API}/channels/{}/users/{}",
        encode(channel),
        encode(username)
    ))
    .await
}

async fn kick_identity(slug: &str, user: &str) -> Option<Value> {
    let channel = KICK_CHANNELS
        .get(slug, |slug| async move {
            match get_json(&format!("{KICK_WEB_API}/channels/{}", encode(&slug))).await {
                Ok(data) => data
                    .get("id")
                    .filter(|id| !id.is_null() && id != &&json!(0))
                    .map(js::string),
                Err(e) => {
                    tracing::error!("[KickBadgeService] Failed to resolve channel {slug}: {e}");
                    None
                }
            }
        })
        .await?;
    KICK_IDENTITIES
        .get(&format!("{channel}:{user}"), |key| async move {
            let (channel, user) = key.split_once(':').unwrap_or((&key, ""));
            let url = format!(
                "{KICK_WEB_API}/channels/{channel}/users/{}/identity",
                encode(user)
            );
            match get_json(&url).await {
                Ok(result) => result
                    .get("data")
                    .and_then(|d| d.get("identity"))
                    .filter(|i| !i.is_null())
                    .cloned(),
                Err(e) => {
                    tracing::error!("[KickBadgeService] Failed to load badges for {user}: {e}");
                    None
                }
            }
        })
        .await
}

/// The image of a badge: the local SVG of public/; else the image of the API of Kick; and else the CDN.
async fn kick_badge_image(id: &str, api_image: Option<&str>) -> String {
    let local = KICK_LOCAL_BADGES
        .get(id, |id| async move {
            let url = format!("{LOCAL_BADGE_PATH}/{}.svg", encode(&id));
            match http()
                .head(format!("{WEB}{url}"))
                .timeout(Duration::from_secs(5))
                .send()
                .await
            {
                Ok(response) => Some(response.status().is_success().then_some(url)),
                Err(_) => None,
            }
        })
        .await
        .flatten();
    local
        .or_else(|| api_image.map(String::from))
        .unwrap_or_else(|| format!("{KICK_BADGE_DATABASE}/{}.svg", encode(id)))
}

async fn kick_badges(slug: &str, user: &str, badges: &[Value]) -> Vec<Value> {
    // The identity gives the images of the API (subscriber, level...); without it, the badges of the message are shown
    let identity = kick_identity(slug, user).await;
    let mut v2: Vec<Value> = identity
        .as_ref()
        .and_then(|i| i.get("badges_v2"))
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    // The API doesn't give them in order: they are sorted by their sort_order
    v2.sort_by_key(|b| {
        b.get("sort_order")
            .and_then(Value::as_f64)
            .map(|n| n as i64)
            .unwrap_or(i64::MAX)
    });
    let mut api: Vec<(String, Option<String>)> = Vec::new();
    for badge in &v2 {
        // Kick also gives the badges available to the user; only the selected ones are shown by the name
        if badge.get("selected") == Some(&Value::Bool(false)) {
            continue;
        }
        let name = js::string_or(badge.get("name"), "undefined");
        let level = badge
            .get("metadata")
            .and_then(|m| m.get("level"))
            .and_then(js::number)
            .unwrap_or(0.0);
        // Every user has level 1: it isn't shown
        if name == "level" && level <= 1.0 {
            continue;
        }
        let id = if name == "level" {
            format!("level:{}", js::format_number(level))
        } else {
            name
        };
        api.push((
            id,
            badge
                .get("image_url")
                .and_then(Value::as_str)
                .map(String::from),
        ));
    }

    let mut resolved: Vec<Value> = Vec::new();
    let mut ids: Vec<String> = api.iter().map(|(id, _)| id.clone()).collect();
    // Without badges in the message, the active ones of the identity
    let list: Vec<Value> = if !badges.is_empty() {
        badges.to_vec()
    } else {
        identity
            .as_ref()
            .and_then(|i| i.get("badges"))
            .and_then(Value::as_array)
            .map(|b| {
                b.iter()
                    .filter(|b| b.get("active").and_then(Value::as_bool) == Some(true))
                    .cloned()
                    .collect()
            })
            .unwrap_or_default()
    };
    ids.extend(
        list.iter()
            .filter_map(|b| text(b, "type").or_else(|| text(b, "id"))),
    );
    for id in ids {
        if id.is_empty() || resolved.iter().any(|b| b["id"] == json!(id)) {
            continue;
        }
        let api_image = api
            .iter()
            .find(|(api_id, _)| *api_id == id)
            .and_then(|(_, image)| image.as_deref());
        let image = kick_badge_image(&id, api_image).await;
        resolved.push(json!({ "id": id, "imageUrl": image }));
    }
    resolved
}

/// The emotes that can be written in a channel. From the web of Kick: its API doesn't give them.
pub async fn kick_emotes(channel: &str) -> anyhow::Result<Value> {
    let url = format!("{KICK_WEB_EMOTES}/{}", encode(channel));
    Ok(parse_kick_emotes(&get_json(&url).await?))
}

/// The groups of the web: the one of the channel has its number, and the ones for everyone (Global, Emojis) a name.
fn parse_kick_emotes(groups: &Value) -> Value {
    let list = |of_channel: bool| -> Vec<Value> {
        groups
            .as_array()
            .into_iter()
            .flatten()
            .filter(|group| group["id"].is_number() == of_channel)
            .filter_map(|group| group["emotes"].as_array())
            .flatten()
            .filter_map(|emote| {
                let id = emote["id"].as_u64()?;
                Some(json!({
                    "id": id.to_string(),
                    "name": emote["name"].as_str()?,
                    "imageUrl": format!("{KICK_EMOTES}/{id}/fullsize"),
                    "subscribersOnly": emote["subscribers_only"] == true,
                }))
            })
            .collect()
    };
    json!({ "channel": list(true), "global": list(false) })
}

/// The text with `[emote:id:name]` split into text and emote fragments.
fn kick_fragments(content: &str) -> Vec<Value> {
    let mut fragments = Vec::new();
    let mut last = 0;
    let mut search = 0;
    while let Some(start) = content[search..].find("[emote:").map(|i| i + search) {
        let rest = &content[start + 7..];
        let digits = rest.bytes().take_while(u8::is_ascii_digit).count();
        let after_id = &rest[digits..];
        let close = after_id
            .strip_prefix(':')
            .and_then(|name| name.find(']').map(|end| (name, end)));
        match close {
            Some((name, end)) if digits > 0 && end > 0 => {
                let id = &rest[..digits];
                if start > last {
                    fragments.push(json!({ "type": "text", "text": &content[last..start] }));
                }
                fragments.push(json!({
                    "type": "emote",
                    "id": id,
                    "text": &name[..end],
                    "imageUrl": format!("{KICK_EMOTES}/{id}/fullsize"),
                }));
                last = start + 7 + digits + 1 + end + 1;
                search = last;
            }
            _ => search = start + 1,
        }
    }
    if last < content.len() {
        fragments.push(json!({ "type": "text", "text": &content[last..] }));
    }
    fragments
}

/// How long StreamElements has to give back a message sent to Kick from Wavyn.
const OWN_MESSAGE_WAIT: Duration = Duration::from_secs(3);

/// StreamElements doesn't always give back the messages sent to Kick: the ones that don't come are shown all the same,
/// as Kick has already accepted them. If it comes later, it isn't repeated (is_known).
pub fn expect_own_kick_message(user_id: String, id: String, content: String) {
    let sent_at = db::now_ms();
    tokio::spawn(async move {
        tokio::time::sleep(OWN_MESSAGE_WAIT).await;
        if chat_cache::author_of(KICK, &id).is_some() {
            return;
        }
        let user = streamelements::user(KICK);
        let slug = text(&user, "login").unwrap_or_default();
        let color = kick_identity(&slug, &user_id)
            .await
            .and_then(|identity| text(&identity, "color"));
        tracing::info!(
            "[Chat] StreamElements no ha devuelto un mensaje enviado a Kick: se muestra el enviado."
        );
        process(
            KICK,
            own_kick_message(&user, &user_id, &id, &content, color, sent_at),
        );
    });
}

/// A message of the streamer as Kick would notify it.
fn own_kick_message(
    user: &Value,
    user_id: &str,
    id: &str,
    content: &str,
    color: Option<String>,
    sent_at: i64,
) -> Value {
    json!({
        "message_id": id,
        "content": content,
        "timestamp": sent_at,
        "sender": {
            "user_id": user_id,
            "username": user.get("displayName"),
            "channel_slug": user.get("login"),
            "identity": {
                "username_color": color,
                "profile_picture": user.get("profileImageUrl"),
                "badges": [{ "type": "broadcaster", "text": "Broadcaster" }],
            },
        },
    })
}

async fn kick(data: &Value) -> Option<Value> {
    let sender = data.get("sender")?;
    let identity = sender.get("identity");
    let user = js::string_or(sender.get("user_id"), "undefined");
    let slug = text(sender, "channel_slug").unwrap_or_else(|| "undefined".into());
    let empty = Vec::new();
    let message_badges = identity
        .and_then(|i| i.get("badges"))
        .and_then(Value::as_array)
        .unwrap_or(&empty);
    let badges = kick_badges(&slug, &user, message_badges).await;
    let content = js::string_or(data.get("content"), "");
    let timestamp = data
        .get("created_at")
        .and_then(Value::as_str)
        .filter(|at| !at.is_empty())
        .and_then(js::parse_date)
        .or_else(|| data.get("timestamp").and_then(Value::as_i64))
        .unwrap_or_else(db::now_ms);
    Some(json!({
        "id": data.get("message_id"),
        "platform": KICK,
        "user": js::compact(json!({
            "id": user,
            "username": sender.get("username"),
            "displayName": sender.get("username"),
            "color": identity.and_then(|i| i.get("username_color")),
            "profileImageUrl": identity.and_then(|i| i.get("profile_picture")),
        })),
        "timestamp": timestamp,
        "badges": badges,
        "isBroadcaster": message_badges.iter().any(|b| b.get("type").and_then(Value::as_str) == Some("broadcaster")),
        "fragments": kick_fragments(&content),
    }))
}

// ── YouTube ──────────────────────────────────────────────────────────────────────────────────────────────────────────

const YOUTUBE_EMOJIS: &str = "https://gist.githubusercontent.com/ZonianMidian/fc833761e7d31a3e64cd0ff288d61067/raw/youtube_emojis.json";
const EMOJI_CACHE_TTL_MS: i64 = 30 * 60 * 1000;

#[derive(Clone)]
struct Emote {
    id: String,
    name: String,
    image: String,
}

/// The custom emojis of YouTube by their name in lower case, for 30 min.
type Emotes = std::sync::Arc<HashMap<String, Emote>>;

static EMOTES: Mutex<Option<(Emotes, i64)>> = Mutex::new(None);
static EMOTES_LOADING: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

async fn youtube_emotes() -> Option<Emotes> {
    let fresh = || {
        EMOTES
            .lock()
            .unwrap()
            .as_ref()
            .filter(|(_, expires)| *expires > db::now_ms())
            .map(|(emotes, _)| emotes.clone())
    };
    if let Some(emotes) = fresh() {
        return Some(emotes);
    }
    let _loading = EMOTES_LOADING.lock().await;
    if let Some(emotes) = fresh() {
        return Some(emotes);
    }
    match get_json(YOUTUBE_EMOJIS).await {
        Ok(Value::Array(items)) => {
            let mut emotes = HashMap::new();
            for item in items {
                let (Some(id), Some(name), Some(image)) = (
                    item.get("id")
                        .and_then(Value::as_str)
                        .filter(|v| !v.is_empty()),
                    item.get("name")
                        .and_then(Value::as_str)
                        .filter(|v| !v.is_empty()),
                    item.get("image")
                        .and_then(Value::as_str)
                        .filter(|v| !v.is_empty()),
                ) else {
                    continue;
                };
                let name = name.strip_prefix(':').unwrap_or(name);
                let name = name.strip_suffix(':').unwrap_or(name).to_string();
                emotes.insert(
                    name.to_lowercase(),
                    Emote {
                        id: id.into(),
                        name,
                        image: image.into(),
                    },
                );
            }
            let emotes = std::sync::Arc::new(emotes);
            *EMOTES.lock().unwrap() = Some((emotes.clone(), db::now_ms() + EMOJI_CACHE_TTL_MS));
            Some(emotes)
        }
        Ok(_) => None,
        Err(e) => {
            tracing::error!("[YouTubeEmoteService] Error cargando emotes: {e}");
            // The old list, if there is one
            EMOTES
                .lock()
                .unwrap()
                .as_ref()
                .map(|(emotes, _)| emotes.clone())
        }
    }
}

/// The text with `:name:` tokens of the custom emojis as emote fragments.
async fn youtube_fragments(text: &str) -> Vec<Value> {
    let mut fragments = Vec::new();
    let mut buffer = String::new();
    let mut emotes = None;
    let mut rest = text;
    while !rest.is_empty() {
        let space = rest.len() - rest.trim_start().len();
        buffer.push_str(&rest[..space]);
        rest = &rest[space..];
        let end = rest.find(char::is_whitespace).unwrap_or(rest.len());
        if end == 0 {
            break;
        }
        let token = &rest[..end];
        rest = &rest[end..];
        let name = token
            .strip_prefix(':')
            .and_then(|t| t.strip_suffix(':'))
            .map(str::trim)
            .filter(|n| !n.is_empty() && token.len() >= 2);
        if let Some(name) = name {
            if emotes.is_none() {
                emotes = Some(youtube_emotes().await);
            }
            if let Some(emote) = emotes
                .as_ref()
                .and_then(|e| e.as_ref())
                .and_then(|e| e.get(&name.to_lowercase()))
            {
                if !buffer.is_empty() {
                    fragments.push(json!({ "type": "text", "text": std::mem::take(&mut buffer) }));
                }
                fragments.push(json!({
                    "type": "emote",
                    "id": format!("youtube:{}", emote.id),
                    "text": emote.name,
                    "imageUrl": emote.image,
                }));
                continue;
            }
        }
        buffer.push_str(token);
    }
    if !buffer.is_empty() {
        fragments.push(json!({ "type": "text", "text": buffer }));
    }
    fragments
}

async fn youtube(data: &Value) -> Option<Value> {
    let id = data
        .get("id")
        .filter(|id| !id.is_null() && id.as_str() != Some(""))?;
    let author = data.get("authorDetails")?;
    let channel = author
        .get("channelId")
        .filter(|c| !c.is_null() && c.as_str() != Some(""))?;
    let display_name = author
        .get("displayName")
        .filter(|n| !n.is_null())
        .unwrap_or(channel);
    let snippet = data.get("snippet");
    let message = snippet
        .and_then(|s| s.get("displayMessage"))
        .filter(|m| !m.is_null())
        .or_else(|| {
            snippet
                .and_then(|s| s.get("textMessageDetails"))
                .and_then(|d| d.get("messageText"))
                .filter(|m| !m.is_null())
        })
        .map(js::string)
        .unwrap_or_default();
    let timestamp = snippet
        .and_then(|s| s.get("publishedAt"))
        .and_then(Value::as_str)
        .filter(|at| !at.is_empty())
        .and_then(js::parse_date)
        .unwrap_or_else(db::now_ms);
    Some(js::compact(json!({
        "id": id,
        "platform": YOUTUBE,
        "user": js::compact(json!({
            "id": channel,
            "username": display_name,
            "displayName": display_name,
            "profileImageUrl": author.get("profileImageUrl"),
        })),
        "timestamp": timestamp,
        "isSubscriber": author.get("isChatSponsor"),
        "isModerator": author.get("isChatModerator"),
        "isBroadcaster": author.get("isChatOwner"),
        "liveChatId": snippet.and_then(|s| s.get("liveChatId")),
        "fragments": youtube_fragments(&message).await,
    })))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn other_channel_in_shared_chat() {
        let data = |source: Value| json!({ "broadcaster_user_id": "1", "source_broadcaster_user_id": source });
        assert!(is_from_other(&data(json!("2"))));
        assert!(!is_from_other(&data(json!("1"))));
        assert!(!is_from_other(&data(json!(""))));
        assert!(!is_from_other(&data(Value::Null)));
    }

    #[tokio::test]
    async fn own_message_of_kick() {
        // Without the channel, the web of Kick isn't asked for the badges
        let data = own_kick_message(
            &json!({ "login": "", "displayName": "Ana", "profileImageUrl": "https://a.b/c.png" }),
            "7",
            "own-message",
            "hola 😀",
            Some("#ff0000".into()),
            1_000,
        );
        let sender = &data["sender"];
        assert_eq!(sender["username"], "Ana");
        assert_eq!(sender["identity"]["username_color"], "#ff0000");
        assert_eq!(sender["identity"]["badges"][0]["type"], "broadcaster");

        let message = json!({
            "id": data["message_id"], "platform": KICK, "user": { "id": "7", "displayName": "Ana" },
            "timestamp": 1_000, "fragments": kick_fragments("hola 😀"),
        });
        assert!(!is_known(&message));
        chat_cache::add(message.clone());
        assert!(is_known(&message));
    }

    #[test]
    fn kick_emotes_of_the_picker() {
        let emotes = parse_kick_emotes(&json!([
            { "id": 668, "slug": "canal", "emotes": [
                { "id": 1, "name": "canalHola", "subscribers_only": true },
                { "id": null, "name": "roto" },
            ] },
            { "id": "Global", "name": "Global", "emotes": [{ "id": 2, "name": "KEKW", "subscribers_only": false }] },
            { "id": "Emoji", "name": "Emojis", "emotes": [{ "id": 3, "name": "emojiAngel" }] },
        ]));
        assert_eq!(
            emotes["channel"],
            json!([{ "id": "1", "name": "canalHola", "imageUrl": "https://files.kick.com/emotes/1/fullsize", "subscribersOnly": true }])
        );
        assert_eq!(emotes["global"].as_array().unwrap().len(), 2);
        assert_eq!(emotes["global"][1]["name"], "emojiAngel");
        assert_eq!(parse_kick_emotes(&json!({}))["channel"], json!([]));
    }

    #[tokio::test]
    #[ignore = "pregunta a la web de Kick"]
    async fn kick_emotes_of_the_web() {
        let emotes = super::kick_emotes("xqc").await.unwrap();
        for scope in ["channel", "global"] {
            println!("{scope}: {}", emotes[scope].as_array().unwrap().len());
            assert!(!emotes[scope].as_array().unwrap().is_empty());
        }
    }

    #[test]
    fn kick_emotes() {
        let fragments = kick_fragments("hola [emote:123:Hey] y [emote:x:no] [emote:45:Wave]");
        assert_eq!(fragments.len(), 4);
        assert_eq!(fragments[0], json!({ "type": "text", "text": "hola " }));
        assert_eq!(fragments[1]["id"], "123");
        assert_eq!(fragments[1]["text"], "Hey");
        assert_eq!(
            fragments[2],
            json!({ "type": "text", "text": " y [emote:x:no] " })
        );
        assert_eq!(
            fragments[3]["imageUrl"],
            "https://files.kick.com/emotes/45/fullsize"
        );
    }
}
