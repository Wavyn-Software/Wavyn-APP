//! The moderation of the YouTube chat through its data API (deleting and sending messages). YouTube doesn't tell the
//! deleted messages through the socket: a deletion is only shown when the app does it.

use crate::i18n::tr;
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
        anyhow::bail!(tr!(
            "app.desktop.youtube.theYoutubeMessageIdentifierIsRequired"
        ));
    }
    let token = token(tr!(
        "app.desktop.youtube.connectYoutubeFromTheModerationWidgetBefore2"
    ))
    .await?;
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
        anyhow::bail!(tr!(
            "app.desktop.youtube.youtubeRejectedTheDeletionTheConnectedAccount"
        ));
    }
    anyhow::bail!(
        "{}",
        error_message(&payload)
            .unwrap_or_else(|| tr!("app.desktop.youtube.deleteFailed", code = code))
    )
}

/// Sends a message to the live chat. The API of YouTube has no replies: a reply starts mentioning the author (@name).
/// The chat (`liveChatId`) comes in the YouTube messages received.
pub async fn send_message(text: &str, live_chat_id: Option<&str>) -> anyhow::Result<()> {
    let message = text.trim();
    if message.is_empty() {
        anyhow::bail!(tr!("desktop.api.theMessageCantBeEmpty"));
    }
    if message.encode_utf16().count() > 200 {
        anyhow::bail!(tr!(
            "desktop.youtube.youtubeDoesntAllowMessagesLongerThan200"
        ));
    }
    let Some(live_chat_id) = live_chat_id.filter(|id| !id.is_empty()) else {
        anyhow::bail!(tr!("app.desktop.youtube.theYoutubeLiveChatOfThisMessage"));
    };
    let token = token(tr!(
        "app.desktop.youtube.connectYoutubeFromTheModerationWidgetBefore"
    ))
    .await?;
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
            .unwrap_or_else(|| tr!("app.desktop.youtube.sendFailed", code = code))
    )
}

// ── The information of the stream ────────────────────────────────────────────────────────────────────────────────────

/// Where the streamer changes the title and the category (the API of YouTube has no category of games).
pub const STUDIO_URL: &str = "https://studio.youtube.com/";
pub const MAX_TITLE: usize = 100;

/// The broadcast of the stream: the one on air, or else the next one scheduled.
async fn current_broadcast(token: &str) -> anyhow::Result<Option<Value>> {
    for status in ["active", "upcoming"] {
        let response = http()
            .get(format!(
                "{API}/liveBroadcasts?part=snippet&broadcastStatus={status}&broadcastType=all&maxResults=1"
            ))
            .bearer_auth(token)
            .timeout(Duration::from_secs(30))
            .send()
            .await?;
        let code = response.status().as_u16();
        let payload: Value = response.json().await.unwrap_or(Value::Null);
        if !(200..300).contains(&code) {
            anyhow::bail!(
                "{}",
                error_message(&payload)
                    .unwrap_or_else(|| tr!("app.desktop.youtube.liveFailed", code = code))
            );
        }
        if let Some(broadcast) = payload.pointer("/items/0").filter(|b| b.is_object()) {
            return Ok(Some(broadcast.clone()));
        }
    }
    Ok(None)
}

/// The title of the stream on air (or the next one): null without any.
pub async fn stream_info() -> anyhow::Result<Value> {
    let token = token(tr!("app.desktop.youtube.youtubeIsNotConnected")).await?;
    let broadcast = current_broadcast(&token).await?;
    let snippet = broadcast.as_ref().and_then(|b| b.get("snippet"));
    Ok(json!({
        "title": snippet.and_then(|s| s.get("title")),
        "live": broadcast.is_some(),
    }))
}

/// The snippet of an update: YouTube empties the fields that don't go in it, so the rest go as they were.
fn title_update(broadcast: &Value, title: &str) -> Value {
    let snippet = broadcast.get("snippet");
    let mut updated = serde_json::Map::new();
    updated.insert("title".into(), json!(title));
    for key in ["description", "scheduledStartTime", "scheduledEndTime"] {
        if let Some(value) = snippet.and_then(|s| s.get(key)).filter(|v| !v.is_null()) {
            updated.insert(key.into(), value.clone());
        }
    }
    json!({ "id": broadcast.get("id"), "snippet": updated })
}

pub async fn update_title(title: &str) -> anyhow::Result<()> {
    let token = token(tr!("app.desktop.youtube.youtubeIsNotConnected")).await?;
    let Some(broadcast) = current_broadcast(&token).await? else {
        anyhow::bail!(tr!("desktop.youtube.thereIsNoYoutubeStreamLiveOr"));
    };
    let response = http()
        .put(format!("{API}/liveBroadcasts?part=snippet"))
        .bearer_auth(token)
        .json(&title_update(&broadcast, title))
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
        error_message(&payload).unwrap_or_else(|| tr!(
            "app.desktop.youtube.youtubeDidntChangeTheTitleHttp",
            code = code
        ))
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_update_keeps_the_rest_of_the_snippet() {
        let broadcast = json!({
            "id": "b1",
            "snippet": {
                "title": "Antes",
                "description": "Descripción",
                "scheduledStartTime": "2026-01-01T20:00:00Z",
                "channelId": "UC1",
            },
        });
        assert_eq!(
            title_update(&broadcast, "Después"),
            json!({
                "id": "b1",
                "snippet": {
                    "title": "Después",
                    "description": "Descripción",
                    "scheduledStartTime": "2026-01-01T20:00:00Z",
                },
            })
        );
    }
}
