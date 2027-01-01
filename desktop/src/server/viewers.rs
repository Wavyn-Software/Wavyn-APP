//! The viewers of the stream in each platform, for the Multi Chat. Every panel asks for them each little while: here they
//! are kept for a moment, so several panels ask the platforms once. YouTube the least, since its quota is shared by all
//! the users of Wavyn. Only Twitch gives the list of who is in the chat.

use std::time::{Duration, Instant};

use serde_json::{Value, json};
use tokio::sync::Mutex;

use super::{KICK, TWITCH, YOUTUBE, kick, moderators, oauth, shared_log, tts, twitch, youtube};

const KEPT: Duration = Duration::from_secs(25);
const KEPT_YOUTUBE: Duration = Duration::from_secs(115);
const KEPT_YOUTUBE_OFFLINE: Duration = Duration::from_secs(175);

/// How a stream is going: None if it isn't on air.
pub type Live = Option<Viewers>;

/// Without the number, the platform doesn't say it (hidden by the streamer).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Viewers(pub Option<i64>);

struct Known {
    at: Instant,
    live: Live,
}

static TWITCH_KNOWN: Mutex<Option<Known>> = Mutex::const_new(None);
static KICK_KNOWN: Mutex<Option<Known>> = Mutex::const_new(None);
static YOUTUBE_KNOWN: Mutex<Option<Known>> = Mutex::const_new(None);

fn known(platform: &str) -> &'static Mutex<Option<Known>> {
    match platform {
        TWITCH => &TWITCH_KNOWN,
        KICK => &KICK_KNOWN,
        _ => &YOUTUBE_KNOWN,
    }
}

fn kept(platform: &str, live: Live) -> Duration {
    match (platform, live) {
        (YOUTUBE, None) => KEPT_YOUTUBE_OFFLINE,
        (YOUTUBE, _) => KEPT_YOUTUBE,
        _ => KEPT,
    }
}

/// Another account: what was known isn't of it.
pub async fn forget(platform: &str) {
    *known(platform).lock().await = None;
}

async fn platform(platform: &'static str) -> Value {
    let connected = oauth::access_token(platform)
        .await
        .is_ok_and(|token| token.is_some());
    if !connected {
        return json!({ "connected": false, "live": false, "viewers": null });
    }
    // Locked while it asks: the other panels wait for the same answer
    let mut known = known(platform).lock().await;
    let fresh = known
        .as_ref()
        .filter(|known| known.at.elapsed() < kept(platform, known.live))
        .map(|known| known.live);
    let live = match fresh {
        Some(live) => live,
        None => {
            let asked = match platform {
                TWITCH => twitch::viewers().await,
                KICK => kick::viewers().await,
                _ => youtube::viewers().await,
            };
            // If it fails, what was known, until the next time
            let live = asked.unwrap_or_else(|e| {
                tracing::debug!("[Viewers] {platform}: {e:#}");
                known.as_ref().and_then(|known| known.live)
            });
            *known = Some(Known {
                at: Instant::now(),
                live,
            });
            live
        }
    };
    json!({
        "connected": true,
        "live": live.is_some(),
        "viewers": live.and_then(|Viewers(count)| count),
    })
}

/// The viewers of every platform (src/hooks/useViewers.ts).
pub async fn count() -> Value {
    let (twitch, kick, youtube, present) = tokio::join!(
        platform(TWITCH),
        platform(KICK),
        platform(YOUTUBE),
        present()
    );
    let mut all = json!({ "twitch": twitch, "kick": kick, "youtube": youtube });
    for (platform, id, users) in present {
        add_present(&mut all[platform], &users, &id);
    }
    all
}

type Present = Vec<(&'static str, String, Vec<Value>)>;
static PRESENT_KNOWN: Mutex<Option<(Instant, Present)>> = Mutex::const_new(None);

/// Who has each channel of the accounts open in Wavyn - Moderation.
async fn present() -> Present {
    // Locked while it asks, like the viewers
    let mut known = PRESENT_KNOWN.lock().await;
    if let Some((at, present)) = &*known
        && at.elapsed() < KEPT
    {
        return present.clone();
    }
    let mut list = Vec::new();
    for (platform, id) in tts::channels().await {
        let answer = shared_log::get(platform, &format!("/presence?channel={platform}:{id}")).await;
        let found = answer.unwrap_or_else(|e| {
            tracing::debug!("[Viewers] Sin los moderadores de {platform}: {e:#}");
            Value::Null
        });
        let mut users = Vec::new();
        for user in found[platform].as_array().into_iter().flatten() {
            if user["id"] == id.as_str() || moderators::moderates(platform, user).await {
                users.push(user.clone());
            }
        }
        list.push((platform, id, users));
    }
    *known = Some((Instant::now(), list.clone()));
    list
}

/// The ones who have the channel open in Wavyn - Moderation: they are in the list, and they count, unless they also watch
/// the stream there (the platform already counts them).
fn add_present(value: &mut Value, present: &[Value], channel_id: &str) {
    if present.is_empty() {
        return;
    }
    let extra = present
        .iter()
        .filter(|user| user["watching"] != true)
        .count() as i64;
    if value["live"] == true
        && let Some(viewers) = value["viewers"].as_i64()
    {
        value["viewers"] = json!(viewers + extra);
    }
    let mods: Vec<Value> = present
        .iter()
        .map(|user| {
            let role = if user["id"] == channel_id {
                "broadcaster"
            } else {
                "moderator"
            };
            json!({
                "id": user["id"],
                "username": user["username"],
                "displayName": user["displayName"],
                "role": role,
            })
        })
        .collect();
    value["mods"] = json!(mods);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn youtube_is_asked_the_least() {
        let live = Some(Viewers(Some(3)));
        assert!(kept(YOUTUBE, None) > kept(YOUTUBE, live));
        assert!(kept(YOUTUBE, live) > kept(TWITCH, live));
        assert_eq!(kept(KICK, None), KEPT);
    }

    #[test]
    fn who_moderates_counts() {
        let present = [
            json!({ "id": "1", "username": "canal", "displayName": "Canal", "watching": true }),
            json!({ "id": "2", "username": "ana", "displayName": "Ana", "watching": false }),
        ];
        let mut live = json!({ "connected": true, "live": true, "viewers": 10 });
        add_present(&mut live, &present, "1");
        assert_eq!(live["viewers"], 11);
        assert_eq!(live["mods"][0]["role"], "broadcaster");
        assert_eq!(live["mods"][1]["role"], "moderator");
        let mut offline = json!({ "connected": true, "live": false, "viewers": null });
        add_present(&mut offline, &present, "1");
        assert!(offline["viewers"].is_null());
        assert_eq!(offline["mods"].as_array().unwrap().len(), 2);
    }
}
