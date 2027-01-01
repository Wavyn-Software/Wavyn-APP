//! The history of moderation of the channel, shared with its moderators: what Wavyn records (viewer.rs) also goes to
//! server-backend (/wavyn-moderation/moderation-log), where Wavyn - Moderation reads it. So nothing is lost while no
//! moderator has it open. It can be turned off in the settings.

use std::sync::Mutex;
use std::time::Duration;

use reqwest::Method;
use serde_json::{Value, json};

use super::{BACKEND, KICK, TWITCH, db, http, kick, oauth, settings, twitch, viewer};

/// The actions go together every few seconds, not with a request each.
const SEND_DELAY: Duration = Duration::from_secs(3);
/// The server takes the actions of the last 10 minutes: one more try later.
const RETRY_DELAY: Duration = Duration::from_secs(60);
/// The most actions a request takes.
const MAX_ENTRIES: usize = 100;

/// The actions waiting to go, with their platform.
static PENDING: Mutex<Vec<(&'static str, Value)>> = Mutex::new(Vec::new());
static SCHEDULED: Mutex<bool> = Mutex::new(false);

fn enabled() -> bool {
    settings::get(settings::SHARE_MODERATION_LOG).as_deref() != Some("false")
}

/// An action as the server takes it (the same fields Wavyn - Moderation sends, so the same action isn't saved twice).
fn entry(sanction: &viewer::Sanction, at: i64) -> Value {
    let mut entry = json!({ "action": sanction.action, "at": at });
    let mut put = |key: &str, value: Option<Value>| {
        if let Some(value) = value {
            entry[key] = value;
        }
    };
    put("moderator", sanction.moderator.clone().map(Value::from));
    put("target", sanction.user_name.clone().map(Value::from));
    put(
        "targetId",
        Some(&sanction.user_id)
            .filter(|id| !id.is_empty() && id.bytes().all(|b| b.is_ascii_digit()))
            .map(|id| Value::from(id.as_str())),
    );
    put("seconds", sanction.seconds.map(Value::from));
    put(
        "detail",
        sanction
            .detail
            .clone()
            .filter(|d| !d.trim().is_empty())
            .map(Value::from),
    );
    put("ref", sanction.reference.clone().map(Value::from));
    entry
}

/// Queues an action just saved, of Twitch or Kick.
pub fn push(sanction: &viewer::Sanction, at: i64) {
    let platform = match sanction.platform {
        TWITCH => TWITCH,
        KICK => KICK,
        _ => return,
    };
    if !enabled() {
        return;
    }
    PENDING
        .lock()
        .unwrap()
        .push((platform, entry(sanction, at)));
    schedule(SEND_DELAY);
}

fn schedule(delay: Duration) {
    let Ok(runtime) = tokio::runtime::Handle::try_current() else {
        return;
    };
    let mut scheduled = SCHEDULED.lock().unwrap();
    if *scheduled {
        return;
    }
    *scheduled = true;
    runtime.spawn(async move {
        tokio::time::sleep(delay).await;
        *SCHEDULED.lock().unwrap() = false;
        flush().await;
    });
}

/// The id of the channel of the account connected on the platform.
async fn channel_id(platform: &str) -> anyhow::Result<String> {
    if platform == TWITCH {
        twitch::own_id().await
    } else {
        kick::own_id().await
    }
}

async fn flush() {
    let items = std::mem::take(&mut *PENDING.lock().unwrap());
    let mut failed = Vec::new();
    for platform in [TWITCH, KICK] {
        let entries: Vec<Value> = items
            .iter()
            .filter(|(p, _)| *p == platform)
            .map(|(_, entry)| entry.clone())
            .collect();
        for batch in entries.chunks(MAX_ENTRIES) {
            if let Err(e) = send(platform, batch).await {
                tracing::warn!("[Historial] No se pudo enviar al servidor el de {platform}: {e:#}");
                failed.extend(batch.iter().map(|entry| (platform, entry.clone())));
            }
        }
    }
    // Once more, with the ones still recent enough for the server.
    let limit = db::now_ms() - 8 * 60_000;
    failed.retain(|(_, entry)| entry["at"].as_i64().is_some_and(|at| at > limit));
    if !failed.is_empty() {
        PENDING.lock().unwrap().extend(failed);
        schedule(RETRY_DELAY);
    }
}

async fn send(platform: &str, entries: &[Value]) -> anyhow::Result<()> {
    if oauth::access_token(platform).await?.is_none() {
        return Ok(());
    }
    let body = json!({ "platform": platform, "channelId": channel_id(platform).await?, "entries": entries });
    request(platform, Method::POST, "/moderation-log", &body).await
}

/// A request to the server with the account of the platform, if there is one.
pub async fn request(
    platform: &str,
    method: Method,
    path: &str,
    body: &Value,
) -> anyhow::Result<()> {
    call(platform, method, path, Some(body)).await?;
    Ok(())
}

/// What the server answers; null without the account of the platform.
pub async fn get(platform: &str, path: &str) -> anyhow::Result<Value> {
    call(platform, Method::GET, path, None).await
}

async fn call(
    platform: &str,
    method: Method,
    path: &str,
    body: Option<&Value>,
) -> anyhow::Result<Value> {
    let Some(token) = oauth::access_token(platform).await? else {
        return Ok(Value::Null);
    };
    let header = if platform == TWITCH {
        "X-Twitch-Token"
    } else {
        "X-Kick-Token"
    };
    let send = |token: String| {
        let mut request = http()
            .request(method.clone(), format!("{BACKEND}/wavyn-moderation{path}"))
            .header(header, token)
            .timeout(Duration::from_secs(20));
        if let Some(body) = body {
            request = request.json(body);
        }
        request.send()
    };
    let mut response = send(token.clone()).await?;
    // The server didn't accept the token: renewed, once.
    if response.status().as_u16() == 401 {
        response = send(oauth::refresh(platform, Some(&token)).await?).await?;
    }
    if !response.status().is_success() {
        anyhow::bail!(
            "HTTP {}: {}",
            response.status().as_u16(),
            response.text().await.unwrap_or_default()
        );
    }
    Ok(response.json().await.unwrap_or(Value::Null))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_actions_go_with_the_fields_of_wavyn_moderation() {
        let sanction = viewer::Sanction {
            id: "x".into(),
            platform: TWITCH,
            action: "delete",
            user_id: "22".into(),
            user_name: Some("Pesado".into()),
            moderator: Some("Mod".into()),
            seconds: None,
            detail: Some("hola".into()),
            reference: Some("m1".into()),
        };
        assert_eq!(
            entry(&sanction, 5),
            json!({ "action": "delete", "at": 5, "moderator": "Mod", "target": "Pesado", "targetId": "22", "detail": "hola", "ref": "m1" })
        );
        let mode = viewer::Sanction {
            user_id: String::new(),
            user_name: None,
            detail: Some(" ".into()),
            reference: None,
            action: "slow",
            seconds: Some(30),
            ..sanction
        };
        assert_eq!(
            entry(&mode, 5),
            json!({ "action": "slow", "at": 5, "moderator": "Mod", "seconds": 30 })
        );
    }
}
