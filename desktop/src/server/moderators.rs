//! What the moderators do in the channel from Wavyn - Moderation: what they write with /say, for the text to speech
//! (tts.rs), and the commands they run (/title, /ban...), which are shown in the Multi Chat. The server of Wavyn tells it
//! through Redis. Anyone can read those notices, so the one of the commands says nothing: they are asked to the server
//! with the account of the owner of the channel.

use std::collections::VecDeque;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use futures_util::{SinkExt, StreamExt};
use serde_json::{Value, json};
use tokio_tungstenite::tungstenite::Message;

use super::{KICK, chat, commands, js, msg, shared_log, tts, ws};

/// How often it is checked whether the accounts are still the same.
const CHECK_INTERVAL: Duration = Duration::from_secs(30);
const RETRY_DELAY: Duration = Duration::from_secs(10);
/// The commands kept for the Multi Chat.
const MAX_COMMANDS: usize = 50;
/// The ones already received: the server gives the ones of the last minutes each time.
const MAX_SEEN: usize = 300;

type Channel = (&'static str, String);

static TASK: Mutex<Option<tokio::task::JoinHandle<()>>> = Mutex::new(None);
static COMMANDS: Mutex<Commands> = Mutex::new(Commands {
    list: Vec::new(),
    seen: VecDeque::new(),
});

fn text<'a>(value: &'a Value, key: &str) -> &'a str {
    value.get(key).and_then(Value::as_str).unwrap_or_default()
}

#[derive(Default)]
struct Commands {
    /// The ones of the Multi Chat (shared/ChannelCommand.ts of Wavyn-Core), the oldest first.
    list: Vec<Value>,
    seen: VecDeque<String>,
}

impl Commands {
    /// The first time it comes from that platform.
    fn is_new(&mut self, platform: &str, command: &Value) -> bool {
        let key = format!("{platform}:{}", text(command, "id"));
        if self.seen.contains(&key) {
            return false;
        }
        if self.seen.len() >= MAX_SEEN {
            self.seen.pop_front();
        }
        self.seen.push_back(key);
        true
    }

    /// The same one run in the two chats is shown once, with its two results.
    fn add(&mut self, platform: &str, command: &Value) {
        let mut result = json!({ "platform": platform, "success": true });
        for key in ["category", "link"] {
            if let Some(value) = command.get(key).filter(|value| value.is_string()) {
                result[key] = value.clone();
            }
        }
        let id = text(command, "id");
        if let Some(results) = self
            .list
            .iter_mut()
            .find(|known| text(known, "id") == id)
            .and_then(|known| known["results"].as_array_mut())
        {
            results.push(result);
            return;
        }
        if self.list.len() >= MAX_COMMANDS {
            self.list.remove(0);
        }
        self.list.push(json!({
            "id": id,
            "timestamp": command["at"],
            "command": text(command, "text"),
            "author": command.pointer("/user/name").and_then(Value::as_str).unwrap_or_default(),
            "results": [result],
        }));
    }
}

fn lock() -> std::sync::MutexGuard<'static, Commands> {
    COMMANDS.lock().unwrap_or_else(|e| e.into_inner())
}

/// The commands for the Multi Chat.
pub fn list() -> Value {
    json!(lock().list)
}

fn broadcast() {
    ws::broadcast(msg::CHAT_COMMANDS, list());
}

/// With the chat.
pub fn clear() {
    lock().list.clear();
    broadcast();
}

pub fn initialize() {
    let mut task = TASK.lock().unwrap();
    if task.is_none() {
        *task = Some(tokio::spawn(listen()));
    }
}

pub fn shutdown() {
    if let Some(task) = TASK.lock().unwrap().take() {
        task.abort();
    }
}

async fn listen() {
    loop {
        let list = tts::channels().await;
        if list.is_empty() {
            tokio::time::sleep(CHECK_INTERVAL).await;
            continue;
        }
        if let Err(e) = session(&list).await {
            tracing::warn!("[Moderadores] Conexión con Redis perdida ({e}): se reconecta.");
            tokio::time::sleep(RETRY_DELAY).await;
        }
    }
}

/// What arrives of a channel.
#[derive(Clone, Copy, Debug, PartialEq)]
enum Topic {
    Tts,
    Commands,
}

impl Topic {
    fn redis_channel(self, (platform, id): &Channel) -> String {
        let name = match self {
            Self::Tts => "tts",
            Self::Commands => "commands",
        };
        format!("wavyn-app:{name}:{platform}:{id}")
    }
}

/// Every channel of Redis to listen to.
fn topics(list: &[Channel]) -> Vec<(String, Topic, Channel)> {
    list.iter()
        .flat_map(|channel| {
            [Topic::Tts, Topic::Commands]
                .map(|topic| (topic.redis_channel(channel), topic, channel.clone()))
        })
        .collect()
}

/// A packet of Redis: `{ channel, message }`, with the message as text.
fn read(raw: &str, topics: &[(String, Topic, Channel)]) -> Option<(Topic, Channel, Value)> {
    let packet: Value = serde_json::from_str(raw).ok()?;
    let name = text(&packet, "channel");
    let (_, topic, channel) = topics.iter().find(|(known, ..)| known == name)?;
    let message = serde_json::from_str(text(&packet, "message")).ok()?;
    Some((*topic, channel.clone(), message))
}

/// Ends without an error when the accounts are others.
async fn session(list: &[Channel]) -> anyhow::Result<()> {
    let topics = topics(list);
    let names: Vec<&str> = topics.iter().map(|(name, ..)| name.as_str()).collect();
    let url = format!(
        "wss://redis.xtomanuel.dev/?mode=sub&channel={}",
        percent_encoding::utf8_percent_encode(&names.join(","), percent_encoding::NON_ALPHANUMERIC)
    );
    let (stream, _) = tokio_tungstenite::connect_async(url).await?;
    let (mut sink, mut source) = stream.split();
    // The ones of while it wasn't listening
    for channel in list {
        tokio::spawn(load(channel.clone()));
    }
    let start = tokio::time::Instant::now() + CHECK_INTERVAL;
    let mut check = tokio::time::interval_at(start, CHECK_INTERVAL);
    let mut awaiting_pong = false;
    loop {
        tokio::select! {
            message = source.next() => match message {
                Some(Ok(Message::Text(raw))) => match read(&raw, &topics) {
                    Some((Topic::Tts, (platform, id), message)) => {
                        tokio::spawn(async move { tts::from_moderator(platform, &id, &message).await });
                    }
                    Some((Topic::Commands, channel, _)) => {
                        tokio::spawn(load(channel));
                    }
                    None => {}
                },
                Some(Ok(Message::Pong(_))) => awaiting_pong = false,
                Some(Ok(Message::Close(_))) | None => anyhow::bail!("cerrada"),
                Some(Ok(_)) => {}
                Some(Err(e)) => return Err(e.into()),
            },
            _ = check.tick() => {
                if tts::channels().await != list {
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

/// Asks the server for the last commands of the channel, and shows the new ones.
async fn load((platform, id): Channel) {
    let answer = match shared_log::get(platform, &format!("/commands?channel={platform}:{id}"))
        .await
    {
        Ok(answer) => answer,
        Err(e) => {
            tracing::warn!("[Moderadores] No se pudieron pedir los comandos de {platform}: {e:#}");
            return;
        }
    };
    for command in answer["commands"].as_array().into_iter().flatten() {
        if !lock().is_new(platform, command) {
            continue;
        }
        let user = &command["user"];
        if text(user, "id") != id && !moderates(platform, user).await {
            tracing::warn!(
                "[Moderadores] Descartado un comando de quien no modera el canal de {platform}."
            );
            continue;
        }
        lock().add(platform, command);
        broadcast();
    }
}

/// Who moderates on Kick, by id: it is asked every few minutes, not every time.
static MODERATES: Mutex<Vec<(String, Instant)>> = Mutex::new(Vec::new());
const MODERATES_KEPT: Duration = Duration::from_secs(5 * 60);

/// The server checks who moderates on Twitch. The API of Kick doesn't say it, so its web is asked from here.
pub async fn moderates(platform: &str, user: &Value) -> bool {
    if platform != KICK {
        return true;
    }
    let Some(slug) = commands::own_kick_slug() else {
        return false;
    };
    let name = ["name", "displayName"]
        .iter()
        .map(|key| text(user, key))
        .find(|name| !name.is_empty())
        .unwrap_or_default();
    let key = format!("{slug}:{}", text(user, "id"));
    {
        let mut known = MODERATES.lock().unwrap();
        known.retain(|(_, at)| at.elapsed() < MODERATES_KEPT);
        if known.iter().any(|(id, _)| *id == key) {
            return true;
        }
    }
    match chat::kick_member(&slug, name).await {
        Ok(member) => {
            let moderates = member["is_moderator"] == json!(true)
                && js::string_or(member.get("id"), "") == text(user, "id");
            if moderates {
                MODERATES.lock().unwrap().push((key, Instant::now()));
            }
            moderates
        }
        Err(e) => {
            tracing::warn!("[Moderadores] No se pudo comprobar en Kick quién modera: {e:#}");
            false
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::server::TWITCH;

    #[test]
    fn packets_of_redis() {
        let topics = topics(&[(TWITCH, "1".to_string())]);
        let packet = |channel: &str| {
            json!({ "channel": channel, "message": json!({ "id": "a" }).to_string() }).to_string()
        };
        let (topic, channel, message) = read(&packet("wavyn-app:tts:twitch:1"), &topics).unwrap();
        assert_eq!((topic, channel), (Topic::Tts, (TWITCH, "1".to_string())));
        assert_eq!(message["id"], "a");
        let (topic, ..) = read(&packet("wavyn-app:commands:twitch:1"), &topics).unwrap();
        assert_eq!(topic, Topic::Commands);
        assert!(read(&packet("wavyn-app:commands:twitch:2"), &topics).is_none());
    }

    #[test]
    fn a_command_of_two_chats_is_shown_once() {
        let mut commands = Commands::default();
        let command = json!({ "id": "a", "at": 5, "text": "/category just", "category": "Just Chatting", "user": { "id": "2", "name": "Ana" } });
        for platform in [TWITCH, KICK, TWITCH] {
            if commands.is_new(platform, &command) {
                commands.add(platform, &command);
            }
        }
        let result = |platform: &str| json!({ "platform": platform, "success": true, "category": "Just Chatting" });
        assert_eq!(
            commands.list,
            [
                json!({ "id": "a", "timestamp": 5, "command": "/category just", "author": "Ana", "results": [result(TWITCH), result(KICK)] })
            ]
        );
    }
}
