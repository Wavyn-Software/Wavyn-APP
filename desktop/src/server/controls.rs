//! What can be turned on, turned off or done from outside (a Stream Deck, a Stream Dock, Macro Deck...), with how it is
//! now: the plugins draw their buttons from here, and anything that opens a URL can press them. A control is the
//! alerts, an overlay, a timer...
//!
//! - `GET /api/controls`: all of them; `/api/controls/<id>`: one.
//! - `GET` or `POST /api/controls/<id>/<action>` (`?time=5m` to add time to a timer): does it and answers how it is left.
//! - The WebSocket: `controls.subscribe` sends them now and every time something changes (`controls.state`);
//!   `controls.run` (`{ request, id, action, time }`) does it and answers with `controls.result`.

use std::sync::{LazyLock, Mutex};
use std::time::Duration;

use serde_json::{Value, json};
use tokio::sync::Notify;

use super::{TWITCH, alerts, api, commands, db, msg, timers, tts, user_error, ws};
use crate::i18n::tr;

const ALERTS: &str = "alerts";
const REPEAT_ALERT: &str = "repeat-alert";
const CLIP: &str = "clip";
const MARKER: &str = "marker";
const CLEAR_CHAT: &str = "clear-chat";
const TIMER_PREFIX: &str = "timer-";

/// The controls that are a setting of an overlay: (control, overlay, setting, turned around).
const SWITCHES: [(&str, &str, &str, bool); 11] = [
    ("tts", tts::OVERLAY, "enabled", false),
    ("event", "event", "visible", false),
    ("social-media", "social-media", "visible", false),
    ("polls", "polls", "visible", false),
    ("polls-results", "polls", "hideResults", true),
    ("predictions", "predictions", "visible", false),
    ("predictions-results", "predictions", "hideResults", true),
    ("chat-shared", "chat", "showSharedChat", false),
    ("wa-chat-shared", "wa-chat", "showSharedChat", false),
    ("lineal-chat-shared", "lineal-chat", "showSharedChat", false),
    (
        "vertical-chat-shared",
        "vertical-chat",
        "showSharedChat",
        false,
    ),
];

static CHANGED: Notify = Notify::const_new();
static TASK: Mutex<Option<tokio::task::JoinHandle<()>>> = Mutex::new(None);
/// One action at a time: each one starts from how the previous one left it.
static LOCK: LazyLock<Mutex<()>> = LazyLock::new(Default::default);

fn switch_name(id: &str) -> &'static str {
    match id {
        "tts" => tr!("app.controls.tts"),
        "event" => tr!("app.controls.event"),
        "social-media" => tr!("app.controls.socialMedia"),
        "polls" => tr!("app.controls.polls"),
        "polls-results" => tr!("app.controls.pollsResults"),
        "predictions" => tr!("app.controls.predictions"),
        "predictions-results" => tr!("app.controls.predictionsResults"),
        "chat-shared" => tr!("app.controls.chatShared"),
        "wa-chat-shared" => tr!("app.controls.waChatShared"),
        "lineal-chat-shared" => tr!("app.controls.linealChatShared"),
        _ => tr!("app.controls.verticalChatShared"),
    }
}

fn switch(id: &str, name: &str, on: bool, text: Option<String>) -> Value {
    json!({
        "id": id, "kind": "switch", "name": name, "on": on, "text": text, "actions": ["toggle", "on", "off"]
    })
}

fn button(id: &str, name: &str) -> Value {
    json!({ "id": id, "kind": "button", "name": name, "on": null, "text": null, "actions": ["run"] })
}

/// A timer as a control, from its state (timers::state): `time` are the milliseconds it shows now, and `direction`,
/// whether they go up (1), down (-1) or are stopped (0). The ones that follow the clock can't be controlled.
fn timer(state: &Value) -> Option<Value> {
    let time = state.get("time")?.as_i64()?;
    let slug = state.get("slug")?.as_str()?;
    let running = state.get("status").and_then(Value::as_str) == Some("running");
    let down = state.get("down").and_then(Value::as_bool) == Some(true);
    let mut actions = vec!["toggle", "start", "pause", "reset", "add", "subtract"];
    if state.get("kind").and_then(Value::as_str) == Some("pomodoro") {
        actions.push("next");
    }
    Some(json!({
        "id": format!("{TIMER_PREFIX}{slug}"),
        "kind": "timer",
        "name": state.get("name").and_then(Value::as_str).filter(|n| !n.is_empty()).unwrap_or(slug),
        "on": running,
        "status": state.get("status"),
        "timer": state.get("kind"),
        "text": state.get("section"),
        "time": time.max(0),
        "direction": match (running, down) {
            (false, _) => 0,
            (true, true) => -1,
            (true, false) => 1,
        },
        "actions": actions,
    }))
}

/// Every control, with how it is now.
pub fn state() -> Value {
    let pending = alerts::repository::pending().len();
    let mut list = vec![
        switch(
            ALERTS,
            tr!("app.controls.alerts"),
            !alerts::SCHEDULER.is_paused(),
            (pending > 0).then(|| pending.to_string()),
        ),
        button(REPEAT_ALERT, tr!("app.controls.repeatAlert")),
    ];
    let timers = timers::state();
    list.extend(
        timers["timers"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(timer),
    );
    list.extend(SWITCHES.iter().map(|(id, overlay, setting, reversed)| {
        let value = api::overlay_read(overlay)[*setting] == Value::Bool(true);
        switch(id, switch_name(id), value != *reversed, None)
    }));
    list.extend([
        button(CLIP, tr!("app.controls.clip")),
        button(MARKER, tr!("app.controls.marker")),
        button(CLEAR_CHAT, tr!("app.controls.clearChat")),
    ]);
    json!({ "now": db::now_ms(), "language": crate::i18n::language(), "controls": list })
}

/// One of them, as it is now.
pub fn get(id: &str) -> Option<Value> {
    state()["controls"]
        .as_array()?
        .iter()
        .find(|control| control["id"] == id)
        .cloned()
}

/// What a switch has to be after an action, or None if it isn't one of its actions.
fn target(action: &str, on: bool) -> Option<bool> {
    match action {
        "on" => Some(true),
        "off" => Some(false),
        "toggle" => Some(!on),
        _ => None,
    }
}

/// Does an action of a control: how it is left.
pub async fn run(id: &str, action: &str, time: Option<&str>) -> anyhow::Result<Value> {
    let invalid = || user_error(400, tr!("app.controls.invalidAction"));
    if let Some(slug) = id.strip_prefix(TIMER_PREFIX) {
        timers::action(slug, action, time)?;
    } else if id == ALERTS {
        let _guard = LOCK.lock().unwrap_or_else(|e| e.into_inner());
        if target(action, !alerts::SCHEDULER.is_paused()).ok_or_else(invalid)? {
            alerts::SCHEDULER.resume();
        } else {
            alerts::SCHEDULER.pause();
        }
        ws::broadcast_scheduler_status();
    } else if let Some((_, overlay, setting, reversed)) =
        SWITCHES.iter().find(|(control, ..)| *control == id)
    {
        let _guard = LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let on = (api::overlay_read(overlay)[*setting] == Value::Bool(true)) != *reversed;
        let value = target(action, on).ok_or_else(invalid)? != *reversed;
        let changes = json!({ *setting: value });
        let settings = api::overlay_save(overlay, &changes);
        // For the overlay, and for its panel if it is open
        ws::broadcast(&format!("{overlay}.settings.updated"), settings);
        ws::broadcast(
            msg::OVERLAY_CHANGED,
            json!({ "overlay": overlay, "changes": changes }),
        );
    } else {
        if ![REPEAT_ALERT, CLIP, MARKER, CLEAR_CHAT].contains(&id) {
            return Err(user_error(404, tr!("app.controls.notFound")));
        }
        if action != "run" {
            return Err(invalid());
        }
        press(id).await?;
    }
    get(id).ok_or_else(|| user_error(404, tr!("app.controls.notFound")))
}

/// The ones that only do something.
async fn press(id: &str) -> anyhow::Result<()> {
    let command = match id {
        REPEAT_ALERT => {
            let last = alerts::repository::last_played()
                .ok_or_else(|| user_error(404, tr!("app.controls.noAlerts")))?;
            alerts::replay(&last.id);
            return Ok(());
        }
        CLIP => commands::Command::Clip,
        MARKER => commands::Command::Marker { note: None },
        _ => commands::Command::Clear,
    };
    let results = commands::run(&command, &[TWITCH])
        .await
        .map_err(|e| user_error(400, e))?;
    match results.iter().find(|result| result["success"] != true) {
        Some(failed) => Err(user_error(
            400,
            failed["error"].as_str().unwrap_or_default(),
        )),
        None => Ok(()),
    }
}

/// Something may have changed: the plugins are told soon.
pub fn changed() {
    CHANGED.notify_one();
}

/// Whether a message of the server can change a control.
pub fn affected_by(kind: &str) -> bool {
    matches!(
        kind,
        msg::ALERT_SCHEDULER_STATUS
            | msg::ALERTS_UPDATED
            | msg::TIMERS_STATE
            | msg::LANGUAGE_CHANGED
    ) || kind.ends_with(".settings.updated")
}

pub fn initialize() {
    let mut task = TASK.lock().unwrap();
    if task.is_some() {
        return;
    }
    *task = Some(tokio::spawn(async {
        loop {
            CHANGED.notified().await;
            // Several changes in a row, in one message
            tokio::time::sleep(Duration::from_millis(50)).await;
            if ws::has_control_clients() {
                ws::send_controls(state());
            }
        }
    }));
}

pub fn shutdown() {
    if let Some(task) = TASK.lock().unwrap().take() {
        task.abort();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn timers_as_controls() {
        let state = json!({
            "slug": "extensible", "name": "", "kind": "extensible", "status": "running", "time": 5000, "down": true
        });
        let control = timer(&state).unwrap();
        assert_eq!(control["id"], "timer-extensible");
        assert_eq!(control["name"], "extensible");
        assert_eq!(control["on"], true);
        assert_eq!(control["direction"], -1);
        assert!(
            !control["actions"]
                .as_array()
                .unwrap()
                .contains(&json!("next"))
        );
        // A clock
        assert_eq!(timer(&json!({ "slug": "hora", "kind": "clock" })), None);
    }

    #[test]
    fn what_a_switch_is_left_as() {
        assert_eq!(target("toggle", true), Some(false));
        assert_eq!(target("toggle", false), Some(true));
        assert_eq!(target("on", true), Some(true));
        assert_eq!(target("off", true), Some(false));
        assert_eq!(target("run", true), None);
    }

    #[test]
    fn the_switches_exist_in_their_overlays() {
        let overlays: Value =
            serde_json::from_str(include_str!("generated/overlays.json")).unwrap();
        for (id, overlay, setting, _) in SWITCHES {
            assert!(overlays[overlay]["defaults"][setting].is_boolean(), "{id}");
        }
    }
}
