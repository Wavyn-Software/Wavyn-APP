//! The connection between Wavyn and its API (server-backend: updates, OAuth, the Kick webhooks...): checked on start,
//! every minute (every 20 s while it doesn't answer) and from the dashboard. Its state goes in the application status.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde_json::{Value, json};

use super::{BACKEND, db, http, status};

const CHECK_INTERVAL: Duration = Duration::from_secs(60);
const RETRY_INTERVAL: Duration = Duration::from_secs(20);
const TIMEOUT: Duration = Duration::from_secs(8);

#[derive(Clone)]
struct Health {
    state: &'static str,
    latency_ms: Option<u64>,
    checked_at: Option<i64>,
    error: Option<&'static str>,
}

static STATUS: Mutex<Health> = Mutex::new(Health {
    state: "checking",
    latency_ms: None,
    checked_at: None,
    error: None,
});
static TIMER: Mutex<Option<tokio::task::JoinHandle<()>>> = Mutex::new(None);
/// The check running now: another request waits for it.
static RUNNING: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

pub fn initialize() {
    schedule(Duration::ZERO);
}

pub fn shutdown() {
    if let Some(timer) = TIMER.lock().unwrap().take() {
        timer.abort();
    }
}

pub fn get() -> Value {
    let health = STATUS.lock().unwrap().clone();
    json!({
        "state": health.state,
        "latencyMs": health.latency_ms,
        "checkedAt": health.checked_at,
        "error": health.error,
    })
}

fn schedule(delay: Duration) {
    let task = tokio::spawn(async move {
        tokio::time::sleep(delay).await;
        check().await;
    });
    if let Some(previous) = TIMER.lock().unwrap().replace(task) {
        previous.abort();
    }
}

/// Checks the API now (if it is being checked, waits for that check).
pub async fn check() {
    let Ok(_running) = RUNNING.try_lock() else {
        let _ = RUNNING.lock().await;
        return;
    };
    let started = Instant::now();
    let result = http()
        .get(format!("{BACKEND}/health"))
        .header("Cache-Control", "no-store")
        .timeout(TIMEOUT)
        .send()
        .await;
    let previous = STATUS.lock().unwrap().state;
    let next = match result {
        Ok(response) if response.status().is_success() => Health {
            state: "online",
            latency_ms: Some(started.elapsed().as_millis() as u64),
            checked_at: Some(db::now_ms()),
            error: None,
        },
        other => {
            // The detail, to the log; in the dashboard, a message for the user
            if previous != "offline" {
                let detail = match other {
                    Ok(response) => format!("HTTP {}", response.status().as_u16()),
                    Err(e) => e.to_string(),
                };
                tracing::warn!("[Backend] La API no responde: {detail}");
            }
            Health {
                state: "offline",
                latency_ms: None,
                checked_at: Some(db::now_ms()),
                error: Some(
                    "No se puede conectar con la API de Wavyn. Se volverá a intentar automáticamente.",
                ),
            }
        }
    };
    let changed = next.state != previous;
    if changed && next.state == "online" && previous == "offline" {
        tracing::info!("[Backend] La API vuelve a responder.");
    }
    let online = next.state == "online";
    *STATUS.lock().unwrap() = next;
    // The latency and the time change on every check: the panels are told only when the state changes
    if changed {
        status::notify_changed();
    }
    if super::state() != "stopped" && super::state() != "stopping" {
        schedule(if online {
            CHECK_INTERVAL
        } else {
            RETRY_INTERVAL
        });
    }
}
