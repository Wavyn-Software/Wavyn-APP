//! The pages of the app open in the browser (src/components/Layout/PagePresence.tsx), so the app doesn't open another
//! window on start if there is one (for example the one left open on a restart or an update, which reloads itself when
//! the app answers again). Kept in open-pages.json: they have to keep counting when the app opens again.

use std::collections::HashMap;
use std::path::PathBuf;

use super::{db, paths};

/// A page that has said nothing in this time is closed: the tabs in the background only tell once a minute and an
/// update closes the app one or two minutes.
const OPEN_PAGE_TTL_MS: i64 = 5 * 60_000;

fn file() -> PathBuf {
    paths::main().join("open-pages.json")
}

/// The last time each page (by its id) said it was open.
fn read() -> HashMap<String, i64> {
    let Ok(text) = std::fs::read_to_string(file()) else {
        return HashMap::new();
    };
    let Ok(serde_json::Value::Object(data)) = serde_json::from_str(&text) else {
        return HashMap::new();
    };
    let now = db::now_ms();
    data.into_iter()
        .filter_map(|(id, at)| {
            let at = at.as_f64()? as i64;
            (now - at < OPEN_PAGE_TTL_MS).then_some((id, at))
        })
        .collect()
}

fn write(pages: &HashMap<String, i64>) {
    let text = serde_json::to_string(pages).unwrap_or_else(|_| "{}".into());
    if let Err(e) = std::fs::write(file(), text) {
        tracing::warn!("[OpenPages] No se pudo guardar open-pages.json: {e}");
    }
}

/// The page is open (closed: it was just closed or reloaded).
pub fn update(id: &str, closed: bool) {
    let mut pages = read();
    if closed {
        pages.remove(id);
    } else {
        pages.insert(id.to_string(), db::now_ms());
    }
    write(&pages);
}

pub fn count() -> usize {
    read().len()
}
