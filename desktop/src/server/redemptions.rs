//! The redemptions of rewards of Twitch (EventSub) and Kick (webhooks through the backend): kept in the activity feed
//! (table alerts, type "redemption") and shown in the Multi Chat, where they can be completed or rejected (giving the
//! points back) if the reward was created by the app of Wavyn.

use std::collections::HashSet;
use std::sync::{LazyLock, Mutex};

use serde_json::{Value, json};

use super::{KICK, TWITCH, alerts, chat, chat_cache, js, msg, oauth, twitch, user_error, ws};

/// The platforms whose account is ready to complete or reject redemptions.
static RESOLVERS: LazyLock<Mutex<HashSet<&'static str>>> = LazyLock::new(Default::default);

pub fn register_resolver(platform: &'static str) {
    RESOLVERS.lock().unwrap().insert(platform);
}

pub fn alert_id(platform: &str, id: &str) -> String {
    format!("redemption:{platform}:{id}")
}

fn points_label(platform: &str) -> &'static str {
    if platform == KICK {
        "puntos"
    } else {
        "puntos del canal"
    }
}

/// A new redemption.
pub struct Event {
    /// RedemptionInfo: id, rewardId, rewardTitle, cost, status, manageable.
    pub redemption: Value,
    /// id, username, displayName and maybe avatar.
    pub user: Value,
    /// What the user wrote when redeeming it.
    pub message: String,
    pub redeemed_at: i64,
    /// The color of the name in the chat.
    pub color: Option<String>,
}

fn notify_feed() {
    ws::publish(msg::ALERTS_UPDATED, json!({}));
}

/// A new redemption, or a change of state of one that was there (Kick tells it with the same event).
pub fn record(platform: &str, event: Event) {
    let redemption_id = js::string_or(event.redemption.get("id"), "");
    let id = alert_id(platform, &redemption_id);
    if alerts::repository::get(&id).is_some() {
        let status = js::string_or(event.redemption.get("status"), "pending");
        update_status(platform, &redemption_id, &status);
        return;
    }
    let title = js::string_or(event.redemption.get("rewardTitle"), "");
    let cost = event
        .redemption
        .get("cost")
        .and_then(js::number)
        .unwrap_or(0.0);
    let payload = json!({
        "user": event.user,
        "message": event.message,
        "redemption": event.redemption,
        "reward": title,
        "rewardId": event.redemption.get("rewardId"),
        "cost": event.redemption.get("cost"),
    });
    // The activity feed and, if its alert is on (and the one of that reward), the queue of the overlay
    alerts::create_feed_event(
        platform,
        "redemption",
        &id,
        "Redemption",
        payload,
        event.redeemed_at,
    );

    let text = event.message.trim();
    let display_name = js::string_or(event.user.get("displayName"), "");
    let message = json!({
        "id": id,
        "platform": platform,
        "system": true,
        "user": js::compact(json!({
            "id": event.user.get("id"),
            "username": event.user.get("username"),
            "displayName": event.user.get("displayName"),
            "color": event.color,
            "profileImageUrl": event.user.get("avatar"),
        })),
        "timestamp": event.redeemed_at,
        "event": {
            "kind": "redemption",
            "text": format!(
                "{display_name} ha reclamado {title} ({} {})",
                js::es_number(cost),
                points_label(platform)
            ),
            "amount": event.redemption.get("cost"),
            "redemption": event.redemption,
        },
        "fragments": if text.is_empty() { json!([]) } else { json!([{ "type": "text", "text": text }]) },
    });
    chat::publish(message);
}

pub fn update_status(platform: &str, redemption_id: &str, status: &str) {
    let id = alert_id(platform, redemption_id);
    let Some(alert) = alerts::repository::get(&id) else {
        return;
    };
    let mut payload = alert.payload;
    if payload
        .pointer("/redemption/status")
        .and_then(Value::as_str)
        == Some(status)
    {
        return;
    }
    if let Some(redemption) = payload.get_mut("redemption").filter(|r| r.is_object()) {
        redemption["status"] = json!(status);
    }
    alerts::repository::update_payload(&id, &payload);
    chat_cache::update(&id, |message| {
        if let Some(redemption) = message
            .pointer_mut("/event/redemption")
            .filter(|r| r.is_object())
        {
            redemption["status"] = json!(status);
        }
    });
    ws::publish(
        msg::REDEMPTION_UPDATED,
        json!({ "platform": platform, "id": redemption_id, "status": status }),
    );
    notify_feed();
}

/// Completing or rejecting from the feed or the Multi Chat.
pub async fn resolve(platform: &str, redemption_id: &str, action: &str) -> anyhow::Result<()> {
    let alert = alerts::repository::get(&alert_id(platform, redemption_id))
        .filter(|alert| alert.kind == "redemption")
        .ok_or_else(|| user_error(400, "No se ha encontrado la recompensa reclamada."))?;
    let redemption = alert.payload.get("redemption").cloned().unwrap_or_default();
    let status = redemption
        .get("status")
        .and_then(Value::as_str)
        .unwrap_or_default();
    if status != "pending" {
        return Err(user_error(
            400,
            if status == "fulfilled" {
                "La recompensa reclamada ya está completada."
            } else {
                "La recompensa reclamada ya está rechazada."
            },
        ));
    }
    let label = oauth::label(platform);
    if redemption.get("manageable").and_then(Value::as_bool) != Some(true) {
        return Err(user_error(
            400,
            format!(
                "Esta recompensa no la ha creado Wavyn: {label} solo deja gestionarla desde su propio panel."
            ),
        ));
    }
    if !RESOLVERS.lock().unwrap().contains(platform) {
        return Err(user_error(400, format!("{label} no está conectado.")));
    }
    let complete = action == "complete";
    let reward = js::string_or(redemption.get("rewardId"), "");
    let id = js::string_or(redemption.get("id"), "");
    let result = match platform {
        TWITCH => {
            twitch::update_redemption_status(
                &reward,
                &id,
                if complete { "FULFILLED" } else { "CANCELED" },
            )
            .await
        }
        KICK => super::kick::resolve_redemption(&id, complete).await,
        _ => Err(user_error(400, format!("{label} no está conectado."))),
    };
    if let Err(error) = result {
        let verb = if complete { "completar" } else { "rechazar" };
        tracing::error!(
            "[Redemptions] No se pudo {verb} la recompensa reclamada {redemption_id}: {error:#}"
        );
        if error
            .downcast_ref::<super::UserError>()
            .is_some_and(|e| e.status == 400)
        {
            return Err(error);
        }
        return Err(user_error(
            400,
            format!(
                "No se ha podido {verb} la recompensa reclamada en {label}. Inténtalo de nuevo en unos segundos."
            ),
        ));
    }
    update_status(
        platform,
        redemption_id,
        if complete { "fulfilled" } else { "canceled" },
    );
    Ok(())
}
