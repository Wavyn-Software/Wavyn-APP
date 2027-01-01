//! Text to speech: what is written with the command of the chat (`!tts hello`) or with /say in the Multi Chat is read by
//! its overlay. The moderators can also use /say from Wavyn - Moderation: the server of Wavyn is told whether they can
//! (only while the overlay is open) and sends here what they write, through Redis.

use std::collections::{HashMap, VecDeque};
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};

use futures_util::{SinkExt, StreamExt};
use reqwest::Method;
use serde_json::{Value, json};
use tokio::sync::watch;
use tokio_tungstenite::tungstenite::Message;

use super::{
    KICK, TWITCH, api, chat, commands, js, kick, msg, oauth, shared_log, streamelements, twitch, ws,
};
use crate::i18n::tr;

pub const OVERLAY: &str = "tts";

/// The longest text TikTok reads at once.
const MAX_TEXT: usize = 300;
/// How often it is checked whether the accounts are still the same.
const CHECK_INTERVAL: Duration = Duration::from_secs(30);
/// The server forgets the channel 5 minutes after the last notice.
const SHARE_INTERVAL: Duration = Duration::from_secs(2 * 60);
const RETRY_DELAY: Duration = Duration::from_secs(10);
const MAX_SEEN: usize = 50;

static TASKS: Mutex<Vec<tokio::task::JoinHandle<()>>> = Mutex::new(Vec::new());
/// The settings have changed, or the overlay has been opened or closed.
static CHANGED: LazyLock<watch::Sender<u64>> = LazyLock::new(|| watch::channel(0).0);
/// The last ones received from Wavyn - Moderation: one sent to two channels of the same person is read once.
static SEEN: Mutex<VecDeque<String>> = Mutex::new(VecDeque::new());

/// Who writes: the streamer can always use it.
#[derive(Clone, Copy, Default)]
struct Roles {
    owner: bool,
    moderator: bool,
    vip: bool,
}

fn allows(permission: &str, roles: Roles) -> bool {
    roles.owner
        || match permission {
            "everyone" => true,
            "vips" => roles.vip,
            "vips-mods" => roles.vip || roles.moderator,
            "mods" => roles.moderator,
            _ => false,
        }
}

fn text<'a>(value: &'a Value, key: &str) -> &'a str {
    value.get(key).and_then(Value::as_str).unwrap_or_default()
}

/// The roles of the author of a message of the chat. The badges of Twitch are `name:version`; the ones of Kick, `name`.
fn roles_of(message: &Value) -> Roles {
    let is = |key: &str| message.get(key).and_then(Value::as_bool) == Some(true);
    let has = |names: &[&str]| {
        message
            .get("badges")
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
            .filter_map(|badge| badge.get("id").and_then(Value::as_str))
            .any(|id| names.contains(&id.split(':').next().unwrap_or(id)))
    };
    Roles {
        owner: is("isBroadcaster"),
        moderator: is("isModerator") || has(&["moderator", "lead_moderator"]),
        vip: has(&["vip"]),
    }
}

/// What can be read aloud: without links, and only as long as TikTok takes.
fn readable(text: &str) -> String {
    let text: Vec<&str> = text
        .split_whitespace()
        .filter(|word| !word.starts_with("http://") && !word.starts_with("https://"))
        .collect();
    text.join(" ").chars().take(MAX_TEXT).collect()
}

/// What follows the command in the message; the emotes aren't read.
fn after_command(message: &Value, command: &str) -> Option<String> {
    let written: String = message
        .get("fragments")?
        .as_array()?
        .iter()
        .filter(|fragment| text(fragment, "type") != "emote")
        .map(|fragment| text(fragment, "text"))
        .collect();
    let (first, rest) = written.trim_start().split_once(char::is_whitespace)?;
    let name = command.trim().trim_start_matches('!');
    let typed = first.strip_prefix('!')?;
    if name.is_empty() || typed.to_lowercase() != name.to_lowercase() {
        return None;
    }
    Some(readable(rest)).filter(|text| !text.is_empty())
}

/// With who sends it before, if the streamer wants it: `Pepe says: hello`.
fn with_author(settings: &Value, author: &str, message: &str) -> String {
    // The underscores of the names aren't read
    let author = author.replace('_', " ");
    let author = author.trim();
    if settings["sayAuthor"] != json!(true) || author.is_empty() {
        return message.to_string();
    }
    tr!("app.desktop.tts.says", author = author, message = message)
}

fn speak(settings: &Value, author: &str, message: &str) {
    let text = with_author(settings, author, message);
    ws::broadcast(msg::TTS_SPEAK, json!({ "text": text }));
}

/// A new message of the chat: it is read if it has the command and who writes it can use it.
pub fn from_chat(message: &Value) {
    // In a shared chat, the ones of the other channels are for their streamer
    if message
        .pointer("/source/own")
        .is_some_and(|own| own == &json!(false))
    {
        return;
    }
    let settings = api::overlay_read(OVERLAY);
    if settings["enabled"] != json!(true) {
        return;
    }
    if let Some(written) = after_command(message, text(&settings, "command"))
        && allows(text(&settings, "permission"), roles_of(message))
    {
        let author = message
            .pointer("/user/displayName")
            .and_then(Value::as_str)
            .unwrap_or_default();
        speak(&settings, author, &written);
    }
}

/// Why nothing can be read aloud now.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Unavailable {
    Disabled,
    OverlayClosed,
}

impl Unavailable {
    /// For the page (src/hooks/useSayUnavailable.ts).
    pub fn code(self) -> &'static str {
        match self {
            Self::Disabled => "disabled",
            Self::OverlayClosed => "overlayClosed",
        }
    }
}

fn check(settings: &Value, overlay_open: bool) -> Option<Unavailable> {
    if settings["enabled"] != json!(true) {
        Some(Unavailable::Disabled)
    } else if !overlay_open {
        Some(Unavailable::OverlayClosed)
    } else {
        None
    }
}

pub fn unavailable() -> Option<Unavailable> {
    check(&api::overlay_read(OVERLAY), ws::has_tts_overlay())
}

/// /say of the Multi Chat: of the streamer, who can always use it.
pub fn say(platform: &str, written: &str) -> Result<(), String> {
    let settings = api::overlay_read(OVERLAY);
    match check(&settings, ws::has_tts_overlay()) {
        Some(Unavailable::Disabled) => return Err(tr!("app.desktop.tts.disabled").into()),
        Some(Unavailable::OverlayClosed) => {
            return Err(tr!("app.desktop.tts.overlayClosed").into());
        }
        None => {}
    }
    let written = readable(written);
    if written.is_empty() {
        return Err(tr!("app.desktop.tts.nothingToRead").into());
    }
    let user = streamelements::user(platform);
    speak(&settings, text(&user, "displayName"), &written);
    Ok(())
}

pub fn changed() {
    CHANGED.send_modify(|count| *count += 1);
}

// ── With Wavyn - Moderation ──────────────────────────────────────────────────────────────────────────────────────────

/// If it can be used now, and if the moderators can.
fn state() -> (bool, bool) {
    let settings = api::overlay_read(OVERLAY);
    (
        check(&settings, ws::has_tts_overlay()).is_none(),
        allows(
            text(&settings, "permission"),
            Roles {
                moderator: true,
                ..Roles::default()
            },
        ),
    )
}

/// The channels of the accounts connected.
async fn channels() -> Vec<(&'static str, String)> {
    let mut list = Vec::new();
    for platform in [TWITCH, KICK] {
        if !matches!(oauth::access_token(platform).await, Ok(Some(_))) {
            continue;
        }
        let id = if platform == TWITCH {
            twitch::own_id().await
        } else {
            kick::own_id().await
        };
        match id {
            Ok(id) if !id.is_empty() => list.push((platform, id)),
            _ => {}
        }
    }
    list
}

pub fn initialize() {
    let mut tasks = TASKS.lock().unwrap();
    if tasks.is_empty() {
        tasks.push(tokio::spawn(share()));
        tasks.push(tokio::spawn(listen()));
    }
}

pub fn shutdown() {
    for task in TASKS.lock().unwrap().drain(..) {
        task.abort();
    }
}

/// Waits until something changes, or a while.
async fn wait(changes: &mut watch::Receiver<u64>, time: Duration) {
    let _ = tokio::time::timeout(time, changes.changed()).await;
}

/// Tells the server whether the moderators can use it: on every change and every 2 minutes while it can be used.
async fn share() {
    let mut changes = CHANGED.subscribe();
    let mut sent: HashMap<String, ((bool, bool), Instant)> = HashMap::new();
    loop {
        let now = state();
        let (enabled, mods) = now;
        if enabled || !sent.is_empty() {
            for (platform, id) in channels().await {
                let key = format!("{platform}:{id}");
                let last = sent.get(&key);
                if last.is_some_and(|(state, at)| *state == now && at.elapsed() < SHARE_INTERVAL)
                    || (!enabled && last.is_none_or(|(state, _)| !state.0))
                {
                    continue;
                }
                let body = json!({ "platform": platform, "channelId": id, "enabled": enabled, "mods": mods });
                match shared_log::request(platform, Method::PUT, "/tts", &body).await {
                    Ok(()) => {
                        sent.insert(key, (now, Instant::now()));
                    }
                    Err(e) => tracing::warn!("[TTS] No se pudo avisar al servidor: {e:#}"),
                }
            }
        }
        wait(&mut changes, CHECK_INTERVAL).await;
    }
}

/// Receives what the moderators write, while it can be used.
async fn listen() {
    let mut changes = CHANGED.subscribe();
    loop {
        let list = if state().0 {
            channels().await
        } else {
            Vec::new()
        };
        if list.is_empty() {
            wait(&mut changes, CHECK_INTERVAL).await;
            continue;
        }
        if let Err(e) = session(&list).await {
            tracing::warn!("[TTS] Conexión con Redis perdida ({e}): se reconecta.");
            tokio::time::sleep(RETRY_DELAY).await;
        }
    }
}

fn redis_channel(platform: &str, id: &str) -> String {
    format!("wavyn-app:tts:{platform}:{id}")
}

/// Ends without an error when it can't be used any more or the accounts are others.
async fn session(list: &[(&'static str, String)]) -> anyhow::Result<()> {
    let names: Vec<String> = list
        .iter()
        .map(|(platform, id)| redis_channel(platform, id))
        .collect();
    let url = format!(
        "wss://redis.xtomanuel.dev/?mode=sub&channel={}",
        percent_encoding::utf8_percent_encode(&names.join(","), percent_encoding::NON_ALPHANUMERIC)
    );
    let (stream, _) = tokio_tungstenite::connect_async(url).await?;
    let (mut sink, mut source) = stream.split();
    let start = tokio::time::Instant::now() + CHECK_INTERVAL;
    let mut check = tokio::time::interval_at(start, CHECK_INTERVAL);
    let mut awaiting_pong = false;
    loop {
        tokio::select! {
            message = source.next() => match message {
                Some(Ok(Message::Text(raw))) => {
                    let Some((platform, id, message)) = read(&raw, list) else {
                        continue;
                    };
                    tokio::spawn(async move { from_moderator(platform, &id, &message).await });
                }
                Some(Ok(Message::Pong(_))) => awaiting_pong = false,
                Some(Ok(Message::Close(_))) | None => anyhow::bail!("cerrada"),
                Some(Ok(_)) => {}
                Some(Err(e)) => return Err(e.into()),
            },
            _ = check.tick() => {
                if !state().0 || channels().await != list {
                    return Ok(());
                }
                if awaiting_pong {
                    anyhow::bail!("no responde");
                }
                awaiting_pong = true;
                sink.send(Message::Ping(Default::default())).await?;
            }
        }
    }
}

/// The channel and the message of a packet of Redis: `{ channel, message }`, with the message as text.
fn read(raw: &str, list: &[(&'static str, String)]) -> Option<(&'static str, String, Value)> {
    let packet: Value = serde_json::from_str(raw).ok()?;
    let channel = text(&packet, "channel");
    let (platform, id) = list
        .iter()
        .find(|(platform, id)| redis_channel(platform, id) == channel)?;
    let message = serde_json::from_str(text(&packet, "message")).ok()?;
    Some((platform, id.clone(), message))
}

/// The first time that id comes.
fn is_new(id: &str) -> bool {
    let mut seen = SEEN.lock().unwrap();
    if seen.iter().any(|known| known == id) {
        return false;
    }
    if seen.len() >= MAX_SEEN {
        seen.pop_front();
    }
    seen.push_back(id.to_string());
    true
}

/// The server checks who moderates on Twitch. The API of Kick doesn't say it, so its web is asked from here.
async fn moderates(platform: &str, user: &Value) -> bool {
    if platform != KICK {
        return true;
    }
    let Some(slug) = commands::own_kick_slug() else {
        return false;
    };
    match chat::kick_member(&slug, text(user, "name")).await {
        Ok(member) => {
            member["is_moderator"] == json!(true)
                && js::string_or(member.get("id"), "") == text(user, "id")
        }
        Err(e) => {
            tracing::warn!("[TTS] No se pudo comprobar en Kick quién modera: {e:#}");
            false
        }
    }
}

async fn from_moderator(platform: &str, channel_id: &str, message: &Value) {
    let settings = api::overlay_read(OVERLAY);
    let user = &message["user"];
    let owner = text(user, "id") == channel_id;
    let roles = Roles {
        owner,
        moderator: !owner,
        vip: false,
    };
    if settings["enabled"] != json!(true) || !allows(text(&settings, "permission"), roles) {
        return;
    }
    if !owner && !moderates(platform, user).await {
        tracing::warn!("[TTS] Descartado un mensaje de quien no modera el canal de {platform}.");
        return;
    }
    let written = readable(text(message, "text"));
    if !written.is_empty() && is_new(text(message, "id")) {
        speak(&settings, text(user, "name"), &written);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn message(written: &str, badge: &str) -> Value {
        json!({
            "badges": [{ "id": badge }],
            "isBroadcaster": false,
            "fragments": [{ "type": "text", "text": written }, { "type": "emote", "text": "Kappa" }],
        })
    }

    #[test]
    fn the_command() {
        let read = |written: &str| after_command(&message(written, ""), "!tts");
        assert_eq!(read("!tts hola  a todos ").as_deref(), Some("hola a todos"));
        assert_eq!(read("!TTS hola").as_deref(), Some("hola"));
        assert_eq!(read("!tts mira https://a.b ya").as_deref(), Some("mira ya"));
        assert_eq!(read("!tts "), None);
        assert_eq!(read("!ttsx hola"), None);
        assert_eq!(read("tts hola"), None);
        assert_eq!(after_command(&message("! hola", ""), "!"), None);
        assert_eq!(readable(&"ñ".repeat(400)).chars().count(), MAX_TEXT);
    }

    #[test]
    fn who_can_use_it() {
        let can = |permission: &str, badge: &str| allows(permission, roles_of(&message("", badge)));
        // Twitch and Kick
        for (moderator, vip) in [("moderator:1", "vip:1"), ("moderator", "vip")] {
            for (permission, mods, vips, others) in [
                ("everyone", true, true, true),
                ("vips", false, true, false),
                ("vips-mods", true, true, false),
                ("mods", true, false, false),
                ("nobody", false, false, false),
            ] {
                assert_eq!(can(permission, moderator), mods, "{permission} {moderator}");
                assert_eq!(can(permission, vip), vips, "{permission} {vip}");
                assert_eq!(can(permission, "subscriber:3"), others, "{permission}");
            }
        }
        // YouTube
        assert!(allows("mods", roles_of(&json!({ "isModerator": true }))));
        // The streamer, always
        assert!(allows(
            "nobody",
            roles_of(&json!({ "isBroadcaster": true }))
        ));
    }

    #[test]
    fn when_it_can_be_used() {
        let on = json!({ "enabled": true });
        assert_eq!(check(&on, true), None);
        assert_eq!(check(&on, false), Some(Unavailable::OverlayClosed));
        assert_eq!(
            check(&json!({ "enabled": false }), true),
            Some(Unavailable::Disabled)
        );
    }

    #[test]
    fn the_author() {
        let on = json!({ "sayAuthor": true });
        let read = with_author(&on, "Pepe_22", "hola {author}");
        assert!(
            read.starts_with("Pepe 22 ") && read.ends_with(": hola {author}"),
            "{read}"
        );
        assert_eq!(with_author(&on, "", "hola"), "hola");
        assert_eq!(
            with_author(&json!({ "sayAuthor": false }), "Pepe", "hola"),
            "hola"
        );
    }

    #[test]
    fn packets_of_redis() {
        let list = [(TWITCH, "1".to_string())];
        let packet = |channel: &str| {
            json!({ "channel": channel, "message": json!({ "id": "a", "text": "hola" }).to_string() })
                .to_string()
        };
        let (platform, id, message) = read(&packet("wavyn-app:tts:twitch:1"), &list).unwrap();
        assert_eq!((platform, id.as_str()), (TWITCH, "1"));
        assert_eq!(message["text"], "hola");
        assert!(read(&packet("wavyn-app:tts:twitch:2"), &list).is_none());
        assert!(is_new("tts-test"));
        assert!(!is_new("tts-test"));
    }
}
