//! The WebSocket of the pages and the overlays (ws://localhost:5181): the server sends them its events (alerts, chat,
//! status...) and they send it the actions of the panels. Some messages are only relayed to every client.

use std::collections::{HashMap, HashSet};
use std::sync::{LazyLock, Mutex};

use axum::Router;
use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::http::{HeaderMap, HeaderValue};
use axum::response::Response;
use axum::routing::any;
use futures_util::{SinkExt, StreamExt};
use serde_json::{Value, json};
use tokio::sync::mpsc;

use super::{alerts, chat_cache, controls, moderators, msg, status, tts};

pub const PORT: u16 = 5181;

struct Clients {
    senders: HashMap<String, mpsc::UnboundedSender<String>>,
    alert_overlays: HashSet<String>,
    tts_overlays: HashSet<String>,
    /// The plugins that follow the controls (controls.rs).
    controls: HashSet<String>,
}

static CLIENTS: LazyLock<Mutex<Clients>> = LazyLock::new(|| {
    Mutex::new(Clients {
        senders: HashMap::new(),
        alert_overlays: HashSet::new(),
        tts_overlays: HashSet::new(),
        controls: HashSet::new(),
    })
});

static SERVER: Mutex<Option<Vec<tokio::task::JoinHandle<()>>>> = Mutex::new(None);

/// Sends a message to every client.
pub fn broadcast(kind: &str, data: Value) {
    let text = json!({ "type": kind, "data": data }).to_string();
    let clients = CLIENTS.lock().unwrap();
    for sender in clients.senders.values() {
        let _ = sender.send(text.clone());
    }
    drop(clients);
    if controls::affected_by(kind) {
        controls::changed();
    }
}

pub fn has_control_clients() -> bool {
    !CLIENTS.lock().unwrap().controls.is_empty()
}

pub fn send_controls(state: Value) {
    let text = json!({ "type": msg::CONTROLS_STATE, "data": state }).to_string();
    let clients = CLIENTS.lock().unwrap();
    for sender in clients
        .controls
        .iter()
        .filter_map(|id| clients.senders.get(id))
    {
        let _ = sender.send(text.clone());
    }
}

/// An event of the server for the clients (the EventBus): the chat cache is kept up to date before sending it.
pub fn publish(kind: &str, data: Value) {
    if kind == msg::CHAT_MESSAGE {
        chat_cache::add(data.clone());
    }
    if kind == msg::STREAMELEMENTS_MODERATION {
        let text = |key: &str| data.get(key).and_then(Value::as_str);
        match (text("type"), text("platform")) {
            (Some("delete-message"), Some(platform)) => {
                if let Some(id) = text("messageId") {
                    chat_cache::remove(platform, id);
                }
            }
            (Some("delete-messages"), Some(platform)) => {
                if let Some(user) = text("userId") {
                    chat_cache::remove_by_user(platform, user);
                }
            }
            _ => {}
        }
    }
    broadcast(kind, data);
}

pub fn has_alert_overlay_client() -> bool {
    !CLIENTS.lock().unwrap().alert_overlays.is_empty()
}

pub fn has_tts_overlay() -> bool {
    !CLIENTS.lock().unwrap().tts_overlays.is_empty()
}

fn set_tts_overlay_connected(client: &str, connected: bool) {
    {
        let mut clients = CLIENTS.lock().unwrap();
        if connected && clients.senders.contains_key(client) {
            clients.tts_overlays.insert(client.to_string());
        } else {
            clients.tts_overlays.remove(client);
        }
    }
    tts::changed();
}

fn broadcast_alert_overlay_status() {
    broadcast(
        msg::ALERT_OVERLAY_STATUS,
        json!({ "connected": has_alert_overlay_client() }),
    );
}

fn set_alert_overlay_connected(client: &str, connected: bool) {
    let changed = {
        let mut clients = CLIENTS.lock().unwrap();
        let was = clients.alert_overlays.contains(client);
        if connected && clients.senders.contains_key(client) {
            clients.alert_overlays.insert(client.to_string());
        } else {
            clients.alert_overlays.remove(client);
        }
        was != clients.alert_overlays.contains(client)
    };
    if changed {
        broadcast_alert_overlay_status();
    }
}

fn broadcast_chat_cache() {
    broadcast(msg::CHAT_CACHE_STATE, Value::Array(chat_cache::get_all()));
}

pub fn broadcast_scheduler_status() {
    broadcast(
        msg::ALERT_SCHEDULER_STATUS,
        json!({ "paused": alerts::SCHEDULER.is_paused() }),
    );
}

/// The test alerts of the panel.
fn test_alert_type(kind: &str) -> Option<&'static str> {
    Some(match kind {
        "dashboard.follow" => "follow",
        "dashboard.subscribe" => "subscribe",
        "dashboard.subscribe-gifted" => "subscribe-gifted",
        "dashboard.subscribe-prime" => "subscribe-prime",
        "dashboard.raid" => "raid",
        "dashboard.tip" => "tip",
        "dashboard.cheer" => "cheer",
        "dashboard.redemption" => "redemption",
        "dashboard.kicks" => "kicks",
        _ => return None,
    })
}

/// Messages a client sends and the server relays to every client (a panel that changes the settings of an overlay).
const RELAYED: &[&str] = &[
    msg::APPLICATION_STATUS_UPDATED,
    "chat.settings.updated",
    "wa-chat.settings.updated",
    "lineal-chat.settings.updated",
    "multi-chat.settings.updated",
    "vertical-chat.settings.updated",
    "event.settings.updated",
    "timers.settings.updated",
    "tts.settings.updated",
    "social-media.settings.updated",
    "polls.settings.updated",
    "predictions.settings.updated",
    "starting-soon.settings.updated",
    "ending.settings.updated",
    "be-right-back.settings.updated",
];

fn handle(kind: &str, data: Value, client: &str, reply: &mpsc::UnboundedSender<String>) {
    let send = |kind: &str, data: Value| {
        let _ = reply.send(json!({ "type": kind, "data": data }).to_string());
    };
    let text = |key: &str| data.get(key).and_then(Value::as_str).unwrap_or_default();
    if let Some(alert_type) = test_alert_type(kind) {
        alerts::create_test(alert_type, &data);
        return;
    }
    if RELAYED.contains(&kind) {
        broadcast(kind, data);
        return;
    }
    match kind {
        msg::ALERT_OVERLAY_CONNECT => {
            set_alert_overlay_connected(client, true);
            alerts::SCHEDULER.notify();
        }
        msg::ALERT_OVERLAY_DISCONNECT => set_alert_overlay_connected(client, false),
        msg::TTS_OVERLAY_CONNECT => set_tts_overlay_connected(client, true),
        msg::TTS_OVERLAY_DISCONNECT => set_tts_overlay_connected(client, false),
        msg::ALERT_OVERLAY_GET_STATUS => send(
            msg::ALERT_OVERLAY_STATUS,
            json!({ "connected": has_alert_overlay_client() }),
        ),
        msg::ALERT_AUDIO_ENDED => alerts::audio_ended(text("id")),
        msg::CHAT_CACHE_GET => send(msg::CHAT_CACHE_STATE, Value::Array(chat_cache::get_all())),
        msg::CHAT_CACHE_REMOVE => {
            if chat_cache::remove_by_id(text("messageId")).is_some() {
                broadcast_chat_cache();
            }
        }
        msg::CHAT_CACHE_REMOVE_BY_USER => {
            if !chat_cache::remove_by_user_id(text("userId")).is_empty() {
                broadcast_chat_cache();
            }
        }
        msg::CHAT_CACHE_CLEAR => {
            chat_cache::clear();
            moderators::clear();
            broadcast_chat_cache();
        }
        msg::ALERT_SCHEDULER_PAUSE => {
            alerts::SCHEDULER.pause();
            broadcast_scheduler_status();
        }
        msg::ALERT_SCHEDULER_RESUME => {
            alerts::SCHEDULER.resume();
            broadcast_scheduler_status();
        }
        msg::ALERT_SCHEDULER_GET_STATUS => send(
            msg::ALERT_SCHEDULER_STATUS,
            json!({ "paused": alerts::SCHEDULER.is_paused() }),
        ),
        msg::CONTROLS_SUBSCRIBE => {
            CLIENTS.lock().unwrap().controls.insert(client.to_string());
            send(msg::CONTROLS_STATE, controls::state());
        }
        msg::CONTROLS_RUN => {
            let reply = reply.clone();
            tokio::spawn(async move {
                let text = |key: &str| data.get(key).and_then(Value::as_str);
                let result = controls::run(
                    text("id").unwrap_or_default(),
                    text("action").unwrap_or_default(),
                    text("time"),
                )
                .await;
                let request = data.get("request");
                let data = match result {
                    Ok(control) => json!({ "request": request, "ok": true, "control": control }),
                    Err(e) => json!({ "request": request, "ok": false, "error": e.to_string() }),
                };
                let _ =
                    reply.send(json!({ "type": msg::CONTROLS_RESULT, "data": data }).to_string());
            });
        }
        msg::APPLICATION_GET_STATUS => send(msg::APPLICATION_STATUS, status::get(true)),
        _ => {}
    }
}

async fn connection(socket: WebSocket, foreign: bool) {
    let id = uuid::Uuid::new_v4().to_string();
    let (sender, mut outgoing) = mpsc::unbounded_channel::<String>();
    let count = {
        let mut clients = CLIENTS.lock().unwrap();
        clients.senders.insert(id.clone(), sender.clone());
        clients.senders.len()
    };
    tracing::debug!("[WebSocket] Cliente conectado ({count}) -> {id}");
    let (mut sink, mut stream) = socket.split();
    let writer = tokio::spawn(async move {
        while let Some(text) = outgoing.recv().await {
            if sink.send(Message::Text(text.into())).await.is_err() {
                break;
            }
        }
        let _ = sink.close().await;
    });
    while let Some(Ok(message)) = stream.next().await {
        let text = match message {
            Message::Text(text) => text.to_string(),
            Message::Binary(bytes) => String::from_utf8_lossy(&bytes).into_owned(),
            Message::Close(_) => break,
            _ => continue,
        };
        let Ok(event) = serde_json::from_str::<Value>(&text) else {
            tracing::warn!("[WebSocket] Mensaje no válido recibido.");
            continue;
        };
        let kind = event
            .get("type")
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_string();
        let data = event.get("data").cloned().unwrap_or(Value::Null);
        if foreign && kind.starts_with("controls.") {
            continue;
        }
        // A panic in a handler doesn't close the connection
        let reply = sender.clone();
        let client = id.clone();
        if std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            handle(&kind, data, &client, &reply)
        }))
        .is_err()
        {
            tracing::error!("[WebSocket] Error procesando \"{kind}\".");
        }
    }
    let (was_overlay, was_tts) = {
        let mut clients = CLIENTS.lock().unwrap();
        clients.senders.remove(&id);
        clients.controls.remove(&id);
        (
            clients.alert_overlays.remove(&id),
            clients.tts_overlays.remove(&id),
        )
    };
    writer.abort();
    if was_overlay {
        broadcast_alert_overlay_status();
    }
    if was_tts {
        tts::changed();
    }
    tracing::debug!("[WebSocket] Cliente desconectado.");
}

/// The host of `localhost:5180` or `http://localhost:5180`.
fn host_of(address: &str) -> &str {
    let address = address.split_once("://").map_or(address, |(_, rest)| rest);
    match address.rsplit_once(':') {
        Some((host, port)) if port.chars().all(|c| c.is_ascii_digit()) => host,
        _ => address,
    }
}

/// Whether the page that connects is from another site: any page open in the browser could. The plugins aren't pages,
/// and have no origin.
fn is_foreign(headers: &HeaderMap) -> bool {
    let header = |name| {
        headers
            .get(name)
            .and_then(|v: &HeaderValue| v.to_str().ok())
    };
    let Some(origin) = header("origin").map(host_of) else {
        return false;
    };
    let local = |host: &str| matches!(host, "localhost" | "127.0.0.1" | "[::1]");
    !local(origin) && header("host").map(host_of) != Some(origin)
}

async fn upgrade(headers: HeaderMap, ws: WebSocketUpgrade) -> Response {
    let foreign = is_foreign(&headers);
    ws.max_message_size(64 * 1024 * 1024)
        .on_upgrade(move |socket| connection(socket, foreign))
}

/// Listens on every address (as the old server: OBS can be on another PC), IPv4 and IPv6.
pub async fn initialize() -> anyhow::Result<()> {
    if SERVER.lock().unwrap().is_some() {
        return Ok(());
    }
    let router = Router::new().fallback(any(upgrade));
    let ipv4 = tokio::net::TcpListener::bind(("0.0.0.0", PORT)).await?;
    let mut listeners = vec![ipv4];
    if let Ok(ipv6) = tokio::net::TcpListener::bind(("::", PORT)).await {
        listeners.push(ipv6);
    }
    let tasks = listeners
        .into_iter()
        .map(|listener| {
            let router = router.clone();
            tokio::spawn(async move {
                if let Err(e) = axum::serve(listener, router).await {
                    tracing::error!("[WebSocket] El servidor se ha detenido: {e}");
                }
            })
        })
        .collect();
    *SERVER.lock().unwrap() = Some(tasks);
    tracing::info!("WebSocket en ws://localhost:{PORT}");
    Ok(())
}

/// Closes the server and every connection.
pub fn shutdown() {
    if let Some(tasks) = SERVER.lock().unwrap().take() {
        for task in tasks {
            task.abort();
        }
    }
    let mut clients = CLIENTS.lock().unwrap();
    // Dropping the senders ends the writers, which close the sockets
    clients.senders.clear();
    clients.alert_overlays.clear();
    clients.controls.clear();
    tracing::info!("WebSocket cerrado.");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pages_of_other_sites() {
        let foreign = |origin: Option<&str>, host: &str| {
            let mut headers = HeaderMap::new();
            headers.insert("host", host.parse().unwrap());
            if let Some(origin) = origin {
                headers.insert("origin", origin.parse().unwrap());
            }
            is_foreign(&headers)
        };
        // A plugin
        assert!(!foreign(None, "localhost:5181"));
        assert!(!foreign(Some("http://localhost:5180"), "127.0.0.1:5181"));
        assert!(!foreign(
            Some("http://192.168.1.5:5180"),
            "192.168.1.5:5181"
        ));
        assert!(foreign(Some("https://example.com"), "localhost:5181"));
        assert!(foreign(Some("null"), "localhost:5181"));
    }
}
