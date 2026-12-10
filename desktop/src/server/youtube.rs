//! The moderation of the YouTube chat through its data API (deleting and sending messages). YouTube doesn't tell the
//! deleted messages through the socket: a deletion is only shown when the app does it.

use std::time::Duration;

use serde_json::{Value, json};

use super::{YOUTUBE, http, oauth};

const API: &str = "https://www.googleapis.com/youtube/v3";

pub async fn initialize() {}

pub async fn shutdown() {}

async fn token(missing: &str) -> anyhow::Result<String> {
    oauth::access_token(YOUTUBE)
        .await?
        .ok_or_else(|| anyhow::anyhow!("{missing}"))
}

fn error_message(payload: &Value) -> Option<String> {
    payload
        .pointer("/error/message")
        .and_then(Value::as_str)
        .map(String::from)
}

pub async fn delete_message(message_id: &str) -> anyhow::Result<()> {
    let id = message_id.trim();
    if id.is_empty() {
        anyhow::bail!("El identificador del mensaje de YouTube es obligatorio.");
    }
    let token =
        token("Conecta YouTube desde el widget de moderación antes de borrar mensajes.").await?;
    let response = http()
        .delete(format!(
            "{API}/liveChat/messages?id={}",
            percent_encoding::utf8_percent_encode(id, percent_encoding::NON_ALPHANUMERIC)
        ))
        .bearer_auth(token)
        .timeout(Duration::from_secs(30))
        .send()
        .await?;
    let code = response.status().as_u16();
    if response.status().is_success() {
        return Ok(());
    }
    let payload: Value = response.json().await.unwrap_or(Value::Null);
    let reason = payload
        .pointer("/error/errors/0/reason")
        .and_then(Value::as_str);
    if code == 403 && matches!(reason, Some("insufficientPermissions") | Some("forbidden")) {
        anyhow::bail!(
            "YouTube rechazó el borrado. La cuenta conectada debe ser propietaria o moderadora del canal y autorizar el permiso de moderación."
        );
    }
    anyhow::bail!(
        "{}",
        error_message(&payload)
            .unwrap_or_else(|| format!("YouTube no pudo borrar el mensaje (HTTP {code})."))
    )
}

/// Sends a message to the live chat. The API of YouTube has no replies: a reply starts mentioning the author (@name).
/// The chat (`liveChatId`) comes in the YouTube messages received.
pub async fn send_message(text: &str, live_chat_id: Option<&str>) -> anyhow::Result<()> {
    let message = text.trim();
    if message.is_empty() {
        anyhow::bail!("El mensaje no puede estar vacío.");
    }
    if message.encode_utf16().count() > 200 {
        anyhow::bail!("YouTube no permite mensajes de más de 200 caracteres.");
    }
    let Some(live_chat_id) = live_chat_id.filter(|id| !id.is_empty()) else {
        anyhow::bail!("No se conoce el chat en directo de YouTube de este mensaje.");
    };
    let token =
        token("Conecta YouTube desde el widget de moderación antes de enviar mensajes.").await?;
    let response = http()
        .post(format!("{API}/liveChat/messages?part=snippet"))
        .bearer_auth(token)
        .json(&json!({
            "snippet": {
                "liveChatId": live_chat_id,
                "type": "textMessageEvent",
                "textMessageDetails": { "messageText": message },
            }
        }))
        .timeout(Duration::from_secs(30))
        .send()
        .await?;
    let code = response.status().as_u16();
    if response.status().is_success() {
        return Ok(());
    }
    let payload: Value = response.json().await.unwrap_or(Value::Null);
    anyhow::bail!(
        "{}",
        error_message(&payload)
            .unwrap_or_else(|| format!("YouTube no pudo enviar el mensaje (HTTP {code})."))
    )
}
