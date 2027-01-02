//! The service that reads the texts aloud (the voices of TikTok), which isn't ours: whether it answers and, if it
//! doesn't, whether it is because of the blocks of LaLiga. During the matches, the Spanish internet providers block
//! addresses of Cloudflare and others, and with them pages that have nothing to do with it. https://hayahora.futbol
//! publishes which ones: it is only asked when the service doesn't answer.

use std::collections::{HashMap, HashSet};
use std::io::Read;
use std::net::IpAddr;
use std::sync::LazyLock;
use std::time::{Duration, Instant};

use reqwest::{Url, header};
use serde::Deserialize;
use serde_json::Value;
use tokio::sync::Mutex;

use super::{api, http, settings, tts};

/// The one of always (tiktok-tts.weilnet.workers.dev) only redirects here, and it is on addresses that get blocked.
pub const URL: &str = "https://ottsy.weilbyte.dev/api/generation";
const BLOCKS_URL: &str = "https://hayahora.futbol/estado/data.json";

const TIMEOUT: Duration = Duration::from_secs(8);
/// How long an answer is kept: with a problem, it is asked again sooner, to notice when it is over.
const KEPT: Duration = Duration::from_secs(5 * 60);
const KEPT_PROBLEM: Duration = Duration::from_secs(60);
/// The list of blocks is long (half a megabyte).
const KEPT_BLOCKS: Duration = Duration::from_secs(10 * 60);

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Problem {
    LaLiga,
    /// It doesn't answer, and it isn't for that.
    Down,
}

impl Problem {
    /// For the page (src/components/Layout/VoicesNotice.tsx).
    pub fn code(self) -> &'static str {
        match self {
            Self::LaLiga => "laliga",
            Self::Down => "down",
        }
    }
}

#[derive(Deserialize)]
struct Blocks {
    data: Vec<Address>,
}

/// An address seen from an internet provider, with its changes, the last one at the end.
#[derive(Deserialize)]
struct Address {
    ip: String,
    #[serde(rename = "stateChanges")]
    changes: Vec<Change>,
}

#[derive(Deserialize)]
struct Change {
    /// Blocked.
    state: bool,
}

type Known<T> = LazyLock<Mutex<Option<(Instant, T)>>>;

static PROBLEM: Known<Option<Problem>> = LazyLock::new(Default::default);
static BLOCKED: Known<HashSet<IpAddr>> = LazyLock::new(Default::default);

/// The addresses that some provider blocks now.
fn blocked_now(list: &str) -> serde_json::Result<HashSet<IpAddr>> {
    Ok(serde_json::from_str::<Blocks>(list)?
        .data
        .into_iter()
        .filter(|address| address.changes.last().is_some_and(|change| change.state))
        .filter_map(|address| address.ip.parse().ok())
        .collect())
}

async fn blocked() -> anyhow::Result<HashSet<IpAddr>> {
    let mut known = BLOCKED.lock().await;
    if let Some((at, list)) = &*known
        && at.elapsed() < KEPT_BLOCKS
    {
        return Ok(list.clone());
    }
    let response = http()
        .get(BLOCKS_URL)
        .header(header::ACCEPT_ENCODING, "gzip")
        .timeout(Duration::from_secs(20))
        .send()
        .await?
        .error_for_status()?;
    let zipped = response
        .headers()
        .get(header::CONTENT_ENCODING)
        .is_some_and(|encoding| encoding == "gzip");
    let bytes = response.bytes().await?;
    let mut text = String::new();
    if zipped {
        flate2::read::GzDecoder::new(&bytes[..]).read_to_string(&mut text)?;
    } else {
        text = String::from_utf8(bytes.to_vec())?;
    }
    let list = blocked_now(&text)?;
    *known = Some((Instant::now(), list.clone()));
    Ok(list)
}

async fn addresses(url: &Url) -> HashSet<IpAddr> {
    let Some(host) = url.host_str() else {
        return HashSet::new();
    };
    match tokio::net::lookup_host((host, 443)).await {
        Ok(found) => found.map(|address| address.ip()).collect(),
        Err(_) => HashSet::new(),
    }
}

async fn check(url: &str) -> Option<Problem> {
    // Any answer is good: what matters is getting there
    if http().get(url).timeout(TIMEOUT).send().await.is_ok() {
        return None;
    }
    match blocked().await {
        Ok(blocked) => {
            let own = addresses(&Url::parse(url).ok()?).await;
            Some(if own.is_disjoint(&blocked) {
                Problem::Down
            } else {
                Problem::LaLiga
            })
        }
        // Without the list there is probably no internet either: nothing is blamed
        Err(e) => {
            tracing::debug!("[Voces] Sin la lista de bloqueos: {e:#}");
            None
        }
    }
}

/// What happens to the service now, if something does.
pub async fn problem() -> Option<Problem> {
    // Locked while it asks: the pages open at the same time wait for the same answer
    let mut known = PROBLEM.lock().await;
    if let Some((at, problem)) = &*known
        && at.elapsed()
            < if problem.is_some() {
                KEPT_PROBLEM
            } else {
                KEPT
            }
    {
        return *problem;
    }
    let problem = check(URL).await;
    *known = Some((Instant::now(), problem));
    problem
}

/// The service has just failed: what was known is no longer true.
pub async fn failed() -> Option<Problem> {
    {
        let mut known = PROBLEM.lock().await;
        if matches!(&*known, Some((_, None))) {
            *known = None;
        }
    }
    problem().await
}

/// Whether something reads aloud: the text to speech, or the messages of some alert.
pub fn in_use() -> bool {
    api::overlay_read(tts::OVERLAY)["enabled"] == Value::Bool(true)
        || alerts_read(
            &settings::all()
                .into_iter()
                .map(|setting| (setting.key, setting.value))
                .collect(),
        )
}

/// The settings of an alert are in `streamelements.<platform>.<type>.data`, with its variants; the ones saved before
/// those existed, each in its key (alerts::alert_settings).
fn alerts_read(settings: &HashMap<String, String>) -> bool {
    let reads = |variant: &Value| variant.pointer("/tts/enabled") == Some(&Value::Bool(true));
    settings.iter().any(|(key, value)| {
        if !key.starts_with("streamelements.") {
            return false;
        }
        if let Some(alert) = key.strip_suffix(".tts.enabled") {
            return value == "true"
                && settings
                    .get(&format!("{alert}.data"))
                    .is_none_or(String::is_empty);
        }
        key.ends_with(".data")
            && serde_json::from_str::<Value>(value).is_ok_and(|data| {
                reads(&data["default"])
                    || data["variants"]
                        .as_array()
                        .is_some_and(|variants| variants.iter().any(reads))
            })
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_what_is_blocked_now() {
        let list = r#"{ "lastUpdate": "x", "data": [
            { "ip": "188.114.96.5", "isp": "DIGI", "description": "Cloudflare",
              "stateChanges": [{ "timestamp": "a", "state": false }, { "timestamp": "b", "state": true }] },
            { "ip": "188.114.96.5", "isp": "Movistar", "stateChanges": [{ "timestamp": "a", "state": false }] },
            { "ip": "1.1.1.1", "isp": "DIGI",
              "stateChanges": [{ "timestamp": "a", "state": true }, { "timestamp": "b", "state": false }] },
            { "ip": "2.2.2.2", "isp": "DIGI", "stateChanges": [] }
        ] }"#;
        let blocked = blocked_now(list).unwrap();
        assert_eq!(blocked, HashSet::from(["188.114.96.5".parse().unwrap()]));
    }

    #[test]
    fn the_alerts_that_read() {
        let read = |settings: &[(&str, &str)]| {
            alerts_read(
                &settings
                    .iter()
                    .map(|(key, value)| {
                        (
                            format!("streamelements.twitch.cheer.{key}"),
                            value.to_string(),
                        )
                    })
                    .collect(),
            )
        };
        assert!(read(&[("tts.enabled", "true")]));
        assert!(!read(&[("tts.enabled", "false")]));
        assert!(read(&[(
            "data",
            r#"{ "default": { "tts": { "enabled": true } }, "variants": [] }"#
        )]));
        assert!(read(&[(
            "data",
            r#"{ "default": {}, "variants": [{}, { "tts": { "enabled": true } }] }"#
        )]));
        // The old key no longer counts
        assert!(!read(&[
            ("data", r#"{ "default": {}, "variants": [] }"#),
            ("tts.enabled", "true")
        ]));
        assert!(!read(&[]));
    }

    /// Needs internet: `cargo test voices -- --ignored --nocapture`.
    #[tokio::test]
    #[ignore]
    async fn real() {
        println!("ahora: {:?}", check(URL).await);
        let old = "https://tiktok-tts.weilnet.workers.dev/api/generation";
        println!("la de antes: {:?}", check(old).await);
        println!("no existe: {:?}", check("https://192.0.2.1/").await);
        println!("bloqueadas: {}", blocked().await.unwrap().len());
    }
}
