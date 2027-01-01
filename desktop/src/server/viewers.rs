//! The viewers of the stream in each platform, for the Multi Chat. Every panel asks for them each little while: here they
//! are kept for a moment, so several panels ask the platforms once. YouTube the least, since its quota is shared by all
//! the users of Wavyn. Only Twitch gives the list of who is in the chat.

use std::time::{Duration, Instant};

use serde_json::{Value, json};
use tokio::sync::Mutex;

use super::{KICK, TWITCH, YOUTUBE, kick, oauth, twitch, youtube};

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
    let (twitch, kick, youtube) = tokio::join!(platform(TWITCH), platform(KICK), platform(YOUTUBE));
    json!({ "twitch": twitch, "kick": kick, "youtube": youtube })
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
}
