//! The pub/sub of Redis of the backend (read only): the moderation of the StreamElements widget (deleted messages, for
//! the chat overlays) and the notice of a new version of the app.

use std::sync::Mutex;
use std::time::Duration;

use futures_util::StreamExt;
use serde_json::{Value, json};
use tokio_tungstenite::tungstenite::Message;

use super::{msg, ws};

const MODERATION_CHANNEL: &str = "streamelements:moderation";
const UPDATE_CHANNEL: &str = "wavyn-app:update";
const URL: &str =
    "wss://redis.xtomanuel.dev/?mode=sub&channel=streamelements%3Amoderation%2Cwavyn-app%3Aupdate";

static TASK: Mutex<Option<tokio::task::JoinHandle<()>>> = Mutex::new(None);

pub fn initialize() {
    let mut task = TASK.lock().unwrap();
    if task.is_none() {
        *task = Some(tokio::spawn(run()));
    }
}

pub fn shutdown() {
    if let Some(task) = TASK.lock().unwrap().take() {
        task.abort();
        tracing::info!("[StreamElements Moderation] Redis WS desconectado");
    }
}

/// Connected while the app runs: if the connection falls, it connects again after a few seconds.
async fn run() {
    loop {
        tracing::info!("[WebSocket] Conectando a Redis WS: {URL}");
        match tokio_tungstenite::connect_async(URL).await {
            Ok((mut stream, _)) => {
                tracing::info!("[WebSocket] Redis WS conectado");
                while let Some(message) = stream.next().await {
                    match message {
                        Ok(Message::Text(text)) => handle(&text),
                        Ok(Message::Close(frame)) => {
                            tracing::info!("[WebSocket] Redis WS cerrado: {frame:?}");
                            break;
                        }
                        Ok(_) => {}
                        Err(e) => {
                            tracing::warn!(
                                "[WebSocket] Conexión con Redis perdida ({e}): se reconecta."
                            );
                            break;
                        }
                    }
                }
            }
            Err(e) => tracing::warn!("[WebSocket] Conexión con Redis perdida ({e}): se reconecta."),
        }
        tokio::time::sleep(Duration::from_secs(10)).await;
    }
}

fn handle(raw: &str) {
    let Ok(packet) = serde_json::from_str::<Value>(raw) else {
        tracing::error!("[WebSocket] Error procesando evento: JSON no válido");
        return;
    };
    let (Some(channel), Some(message)) = (
        packet.get("channel").and_then(Value::as_str),
        packet.get("message").and_then(Value::as_str),
    ) else {
        return;
    };
    let Ok(message) = serde_json::from_str::<Value>(message) else {
        tracing::error!("[WebSocket] Error procesando evento de {channel}");
        return;
    };
    match channel {
        MODERATION_CHANNEL => ws::publish(msg::STREAMELEMENTS_MODERATION, message),
        UPDATE_CHANNEL
            if message.get("type").and_then(Value::as_str) == Some("update.available") =>
        {
            ws::publish(
                msg::UPDATE_AVAILABLE,
                json!({
                    "fileName": message.get("fileName"),
                    "version": message.get("version"),
                    "timestamp": message.get("timestamp"),
                }),
            );
        }
        _ => {}
    }
}
