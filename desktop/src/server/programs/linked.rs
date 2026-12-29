//! The programs that open when another one does: with OBS, for example, Streamer.bot.
//!
//! Only while Wavyn is open, and only when the other one opens: the ones already open when Wavyn starts don't count.

use std::collections::{BTreeMap, HashSet};
use std::path::PathBuf;
use std::time::Duration;

use anyhow::Context;
use serde::{Deserialize, Serialize};

use super::catalog::{self, CATALOG, Mode};
use super::find::{self, Place, Process};
use super::{Choice, open_all, place_of};
use crate::server::settings;

/// In JSON, by the identifier of the program that opens the others.
const SETTING: &str = "application.programs.linked";
/// How often it looks at which programs are open.
const EVERY: Duration = Duration::from_secs(3);

#[derive(Default, Serialize, Deserialize)]
pub struct Link {
    /// Where the program that opens the others was: Windows can forget the ones that aren't installed.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub file: Option<PathBuf>,
    pub opens: BTreeMap<String, Choice>,
}

pub type Links = BTreeMap<String, Link>;

pub fn links() -> Links {
    settings::get(SETTING)
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

/// Makes a program open when another one does, or not any more without `mode`. It reads the disk: not in a task of the
/// runtime.
pub fn link(with: &str, id: &str, mode: Option<Mode>) -> anyhow::Result<()> {
    let trigger = catalog::find(with).with_context(|| with.to_string())?;
    let program = catalog::find(id).with_context(|| id.to_string())?;
    anyhow::ensure!(trigger.id != program.id, "{id}: {with}");
    let mut links = links();
    if let Some(mode) = mode {
        anyhow::ensure!(program.modes().contains(&mode), "{id}: {mode:?}");
        let mut places = find::all();
        let known = super::known_files();
        let mut file_of = |id| match place_of(places.remove(id), known.get(id)) {
            Some(Place::File(file)) => Some(file),
            _ => None,
        };
        let link = links.entry(with.to_string()).or_default();
        link.file = file_of(trigger.id);
        let choice = Choice {
            enabled: true,
            mode,
            file: file_of(program.id),
        };
        link.opens.insert(id.to_string(), choice);
    } else if let Some(link) = links.get_mut(with) {
        link.opens.remove(id);
        if link.opens.is_empty() {
            links.remove(with);
        }
    }
    settings::set(SETTING, &serde_json::to_string(&links)?)?;
    Ok(())
}

/// Which programs have opened since the last time.
#[derive(Default)]
struct Watch {
    /// None until the first time: what was already open hasn't opened now.
    open: Option<HashSet<&'static str>>,
}

impl Watch {
    fn look(&mut self, processes: &[Process]) -> Vec<&'static str> {
        let now: HashSet<_> = CATALOG
            .iter()
            .filter(|program| processes.iter().any(|process| program.is(process)))
            .map(|program| program.id)
            .collect();
        let before = self.open.replace(now.clone());
        match before {
            Some(before) => now.difference(&before).copied().collect(),
            None => Vec::new(),
        }
    }
}

/// Looks at which programs open, and opens the ones linked to them.
pub async fn watch() {
    let mut watch = Watch::default();
    loop {
        // Every time, also without any link: when the first one is chosen, what is open is already known
        if let Ok(processes) = tokio::task::spawn_blocking(find::processes).await {
            let opened = watch.look(&processes);
            if !opened.is_empty() {
                let mut links = links();
                for id in opened {
                    let Some(link) = links.remove(id) else {
                        continue;
                    };
                    tracing::info!("[Programs] Se ha abierto {id}: se abren los suyos.");
                    // Apart: it goes on looking while they open
                    tokio::spawn(open_all(link.opens));
                }
            }
        }
        tokio::time::sleep(EVERY).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn processes(names: &[&str]) -> Vec<Process> {
        let process = |name: &&str| Process {
            id: 1,
            name: name.to_string(),
        };
        names.iter().map(process).collect()
    }

    #[test]
    fn only_what_opens_while_looking() {
        let mut watch = Watch::default();
        assert!(watch.look(&processes(&["obs64.exe"])).is_empty());
        assert!(watch.look(&processes(&["obs64.exe"])).is_empty());
        assert!(watch.look(&processes(&["explorer.exe"])).is_empty());
        assert_eq!(watch.look(&processes(&["obs64.exe"])), ["obs"]);
        assert_eq!(
            watch.look(&processes(&["obs64.exe", "streamer.bot.exe"])),
            ["streamerbot"]
        );
        assert!(
            watch
                .look(&processes(&["obs64.exe", "streamer.bot.exe"]))
                .is_empty()
        );
    }

    #[test]
    fn the_links_are_read_as_they_are_saved() {
        let text = r#"{"obs":{"file":"E:\\obs\\obs64.exe","opens":{"streamerbot":{"enabled":true,"mode":"minimized"}}}}"#;
        let links: Links = serde_json::from_str(text).unwrap();
        assert!(links["obs"].opens["streamerbot"].mode == Mode::Minimized);
        assert_eq!(serde_json::to_string(&links).unwrap(), text);
    }
}
