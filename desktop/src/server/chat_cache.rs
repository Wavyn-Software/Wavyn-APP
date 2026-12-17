//! The last messages of the chat, in memory (the clients ask for them through the socket): emptied on every start.

use std::collections::VecDeque;
use std::sync::Mutex;

use serde_json::{Value, json};

const MAX_MESSAGES: usize = 500;

/// Insertion order: the oldest first.
static MESSAGES: Mutex<Vec<Value>> = Mutex::new(Vec::new());

fn id_of(message: &Value) -> Option<&str> {
    message.get("id").and_then(Value::as_str)
}

fn platform_of(message: &Value) -> Option<&str> {
    message.get("platform").and_then(Value::as_str)
}

fn user_id_of(message: &Value) -> Option<&str> {
    message.pointer("/user/id").and_then(Value::as_str)
}

fn is_redemption(message: &Value) -> bool {
    message
        .pointer("/event/redemption")
        .is_some_and(|r| !r.is_null())
}

/// What has been written since Wavyn started, also the deleted messages: the history of each user.
struct Written {
    platform: String,
    user_id: String,
    user_name: String,
    id: String,
    at: i64,
    text: String,
    deleted: bool,
}

const MAX_HISTORY: usize = 5000;

/// The oldest first.
static HISTORY: Mutex<VecDeque<Written>> = Mutex::new(VecDeque::new());

fn history() -> std::sync::MutexGuard<'static, VecDeque<Written>> {
    HISTORY.lock().unwrap_or_else(|e| e.into_inner())
}

fn remember(message: &Value) {
    let text: String = message
        .get("fragments")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(|f| f.get("text").and_then(Value::as_str))
        .collect();
    let (Some(id), Some(platform), Some(user_id)) =
        (id_of(message), platform_of(message), user_id_of(message))
    else {
        return;
    };
    if text.trim().is_empty() {
        return;
    }
    let mut history = history();
    history.push_back(Written {
        platform: platform.into(),
        user_id: user_id.into(),
        user_name: ["/user/displayName", "/user/username"]
            .iter()
            .find_map(|key| message.pointer(key).and_then(Value::as_str))
            .unwrap_or_default()
            .into(),
        id: id.into(),
        at: message
            .get("timestamp")
            .and_then(Value::as_f64)
            .map(|at| at as i64)
            .unwrap_or_else(super::db::now_ms),
        text,
        deleted: false,
    });
    if history.len() > MAX_HISTORY {
        history.pop_front();
    }
}

fn mark_deleted(predicate: impl Fn(&Written) -> bool) {
    for item in history().iter_mut().filter(|item| predicate(item)) {
        item.deleted = true;
    }
}

/// The messages of a user, the newest first.
pub fn messages_of(platform: &str, user_id: &str) -> Vec<Value> {
    history()
        .iter()
        .rev()
        .filter(|item| item.platform == platform && item.user_id == user_id)
        .map(|item| json!({ "id": item.id, "at": item.at, "text": item.text, "deleted": item.deleted }))
        .collect()
}

/// The id of a user by their name (or login), from their messages since Wavyn started.
pub fn id_of_name(platform: &str, name: &str) -> Option<String> {
    let name = name.trim_start_matches('@');
    history()
        .iter()
        .rev()
        .find(|item| item.platform == platform && item.user_name.eq_ignore_ascii_case(name))
        .map(|item| item.user_id.clone())
}

/// The name of a user, from their last message since Wavyn started.
pub fn name_of(platform: &str, user_id: &str) -> Option<String> {
    history()
        .iter()
        .rev()
        .find(|item| {
            item.platform == platform && item.user_id == user_id && !item.user_name.is_empty()
        })
        .map(|item| item.user_name.clone())
}

/// The id of who wrote a message and its text.
pub fn author_of(platform: &str, message_id: &str) -> Option<(String, String)> {
    history()
        .iter()
        .rev()
        .find(|item| item.platform == platform && item.id == message_id)
        .map(|item| (item.user_id.clone(), item.text.clone()))
}

fn lock() -> std::sync::MutexGuard<'static, Vec<Value>> {
    MESSAGES.lock().unwrap_or_else(|e| e.into_inner())
}

pub fn add(message: Value) {
    let Some(id) = id_of(&message).map(String::from) else {
        return;
    };
    let mut messages = lock();
    if messages.iter().any(|m| id_of(m) == Some(id.as_str())) {
        return;
    }
    remember(&message);
    messages.push(message);
    let excess = messages.len().saturating_sub(MAX_MESSAGES);
    if excess > 0 {
        messages.drain(..excess);
    }
}

/// Replaces a message (the state of a redemption).
pub fn update(message_id: &str, change: impl FnOnce(&mut Value)) -> Option<Value> {
    let mut messages = lock();
    let message = messages.iter_mut().find(|m| id_of(m) == Some(message_id))?;
    change(message);
    Some(message.clone())
}

pub fn get_all() -> Vec<Value> {
    lock().clone()
}

pub fn remove(platform: &str, message_id: &str) -> Option<Value> {
    mark_deleted(|item| item.platform == platform && item.id == message_id);
    let mut messages = lock();
    let index = messages
        .iter()
        .position(|m| id_of(m) == Some(message_id) && platform_of(m) == Some(platform))?;
    Some(messages.remove(index))
}

pub fn remove_by_id(message_id: &str) -> Option<Value> {
    mark_deleted(|item| item.id == message_id);
    let mut messages = lock();
    let index = messages.iter().position(|m| id_of(m) == Some(message_id))?;
    Some(messages.remove(index))
}

fn remove_where(predicate: impl Fn(&Value) -> bool) -> Vec<Value> {
    let mut messages = lock();
    let (removed, kept): (Vec<Value>, Vec<Value>) = std::mem::take(&mut *messages)
        .into_iter()
        .partition(&predicate);
    *messages = kept;
    removed
}

// The redemptions stay although the messages of the user are deleted (ban, timeout): they can still be completed or
// rejected (refunding the points).
pub fn remove_by_user(platform: &str, user_id: &str) -> Vec<Value> {
    mark_deleted(|item| item.platform == platform && item.user_id == user_id);
    remove_where(|m| {
        platform_of(m) == Some(platform) && user_id_of(m) == Some(user_id) && !is_redemption(m)
    })
}

pub fn remove_by_user_id(user_id: &str) -> Vec<Value> {
    mark_deleted(|item| item.user_id == user_id);
    remove_where(|m| user_id_of(m) == Some(user_id) && !is_redemption(m))
}

pub fn clear() {
    lock().clear();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn history_of_a_user() {
        let message = |id: &str, user: &str, text: &str| {
            json!({
                "id": id,
                "platform": "history-test",
                "user": { "id": user },
                "timestamp": 1000,
                "fragments": [{ "type": "text", "text": text }],
            })
        };
        add(message("h1", "1", "hola"));
        add(message("h2", "2", "otro"));
        add(message("h3", "1", "adiós"));
        remove("history-test", "h1");

        let written = messages_of("history-test", "1");
        let texts: Vec<_> = written
            .iter()
            .map(|m| (m["text"].as_str().unwrap(), m["deleted"].as_bool().unwrap()))
            .collect();
        assert_eq!(texts, [("adiós", false), ("hola", true)]);
        assert_eq!(
            author_of("history-test", "h2"),
            Some(("2".into(), "otro".into()))
        );
    }
}
