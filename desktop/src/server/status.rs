//! The state of the application for the dashboard (shared/models/ApplicationStatus.ts): the application, its API, the
//! WebSocket and the connections of each platform. Without the tokens: the WebSocket is open to the local network.

use serde_json::{Value, json};

use super::{KICK, TWITCH, YOUTUBE, health, kick, msg, settings, streamelements, twitch, ws};

fn platform(platform: &str) -> Value {
    let field = |name: &str| settings::get(&settings::se_key(platform, name));
    let configured = streamelements::jwt(platform).is_some();
    let user = streamelements::user(platform);
    let access_token = field("widget_moderation_access_token");
    let refresh_token = field("widget_moderation_refresh_token");
    let events = match platform {
        TWITCH => twitch::events_health(),
        KICK => kick::events_health(),
        _ => Value::Null,
    };
    json!({
        "configured": configured,
        "connected": configured && !user.is_null(),
        "realtime": streamelements::realtime_status(platform),
        "events": events,
        "user": user,
        "channel": field("channel"),
        "widgetModeration": {
            "connected": access_token.as_deref().is_some_and(|t| !t.is_empty())
                && refresh_token.as_deref().is_some_and(|t| !t.is_empty()),
            "url": field("widget_moderation_url"),
            "expiresAt": streamelements::widget_expires_at(platform),
        },
    })
}

pub fn get(socket_connected: bool) -> Value {
    json!({
        "application": { "state": super::state() },
        "backend": health::get(),
        "socket": { "connected": socket_connected },
        "streamElements": {
            "twitch": platform(TWITCH),
            "kick": platform(KICK),
            "youtube": platform(YOUTUBE),
        },
    })
}

/// Sends the status to every panel.
pub fn notify_changed() {
    ws::broadcast(msg::APPLICATION_STATUS_UPDATED, get(false));
}
