//! The last messages of the chat, in memory (the clients ask for them through the socket): emptied on every start.

use std::sync::Mutex;

use serde_json::Value;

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
    let mut messages = lock();
    let index = messages
        .iter()
        .position(|m| id_of(m) == Some(message_id) && platform_of(m) == Some(platform))?;
    Some(messages.remove(index))
}

pub fn remove_by_id(message_id: &str) -> Option<Value> {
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
    remove_where(|m| {
        platform_of(m) == Some(platform) && user_id_of(m) == Some(user_id) && !is_redemption(m)
    })
}

pub fn remove_by_user_id(user_id: &str) -> Vec<Value> {
    remove_where(|m| user_id_of(m) == Some(user_id) && !is_redemption(m))
}

pub fn clear() {
    lock().clear();
}
