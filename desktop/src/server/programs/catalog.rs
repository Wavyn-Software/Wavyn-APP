//! The programs for streaming Wavyn can open, and what each one accepts.

/// How its window opens. `Tray` only for the programs that can: there is no way to do it from outside.
#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    Window,
    Maximized,
    Minimized,
    Tray,
}

pub struct Program {
    pub id: &'static str,
    pub name: &'static str,
    /// Its executables, also the names of its processes. The first one found is the one opened.
    pub files: &'static [&'static str],
    /// Its package of the Microsoft Store (the start of its name) and the application inside.
    pub store: Option<(&'static str, &'static str)>,
    /// Its folder in %LOCALAPPDATA%, with an `Update.exe` that opens the version in use.
    pub updater: Option<&'static str>,
    /// Its number in Steam, that has to open it.
    pub steam: Option<u32>,
    /// What it is asked to start in the notification area.
    pub tray: Option<&'static str>,
    /// Its window has a fixed size.
    pub fixed: bool,
}

impl Program {
    pub fn modes(&self) -> Vec<Mode> {
        let mut modes = vec![Mode::Window];
        if !self.fixed {
            modes.push(Mode::Maximized);
        }
        modes.push(Mode::Minimized);
        if self.tray.is_some() {
            modes.push(Mode::Tray);
        }
        modes
    }
}

const fn program(id: &'static str, name: &'static str, files: &'static [&'static str]) -> Program {
    Program {
        id,
        name,
        files,
        store: None,
        updater: None,
        steam: None,
        tray: None,
        fixed: false,
    }
}

const fn tray(mut program: Program, arguments: &'static str) -> Program {
    program.tray = Some(arguments);
    program
}

const fn fixed(mut program: Program) -> Program {
    program.fixed = true;
    program
}

const fn store(mut program: Program, package: &'static str, app: &'static str) -> Program {
    program.store = Some((package, app));
    program
}

const fn updater(mut program: Program, folder: &'static str) -> Program {
    program.updater = Some(folder);
    program
}

const fn steam(mut program: Program, number: u32) -> Program {
    program.steam = Some(number);
    program
}

/// The arguments for the tray are the ones each program documents or puts in the registry to start with Windows. To add a
/// program, its executable is enough.
pub static CATALOG: &[Program] = &[
    // The stream
    // https://obsproject.com/kb/launch-parameters
    tray(
        program("obs", "OBS Studio", &["obs64.exe"]),
        "--minimize-to-tray",
    ),
    program(
        "streamlabs",
        "Streamlabs Desktop",
        &["Streamlabs Desktop.exe", "Streamlabs OBS.exe"],
    ),
    program(
        "meld",
        "Meld Studio",
        &["MeldStudio.exe", "Meld Studio.exe"],
    ),
    program("prism", "PRISM Live Studio", &["PRISMLiveStudio.exe"]),
    program("xsplit", "XSplit Broadcaster", &["XSplit.Core.exe"]),
    program("vmix", "vMix", &["vMix64.exe", "vMix.exe"]),
    program(
        "tiktok-studio",
        "TikTok LIVE Studio",
        &["TikTok LIVE Studio.exe"],
    ),
    // Automation
    program("streamerbot", "Streamer.bot", &["Streamer.bot.exe"]),
    program("speakerbot", "Speaker.bot", &["Speaker.bot.exe"]),
    program("sammi", "SAMMI", &["SAMMI Core.exe"]),
    program("mixitup", "Mix It Up", &["MixItUp.exe"]),
    program("firebot", "Firebot", &["Firebot v5.exe", "Firebot.exe"]),
    program(
        "streamlabs-chatbot",
        "Streamlabs Chatbot",
        &["Streamlabs Chatbot.exe"],
    ),
    program(
        "crowd-control",
        "Crowd Control",
        &["CrowdControl.exe", "Crowd Control.exe"],
    ),
    program(
        "social-stream",
        "Social Stream Ninja",
        &["socialstream.exe", "SocialStream.exe"],
    ),
    // Button pads
    tray(
        program("stream-deck", "Elgato Stream Deck", &["StreamDeck.exe"]),
        "--runinbk",
    ),
    tray(
        program("stream-dock", "Stream Dock", &["StreamDock.exe"]),
        "--RunInBackground",
    ),
    tray(
        program(
            "macro-deck",
            "Macro Deck",
            &["MacroDeck.exe", "Macro Deck 2.exe"],
        ),
        "--autostart --minimized",
    ),
    program("touch-portal", "Touch Portal", &["TouchPortal.exe"]),
    program("companion", "Bitfocus Companion", &["Companion.exe"]),
    program(
        "loupedeck",
        "Loupedeck",
        &["Loupedeck2.exe", "Loupedeck.exe"],
    ),
    // Sound and image
    store(
        program(
            "wave-link",
            "Elgato Wave Link",
            &["Elgato.WaveLink.exe", "WaveLink.exe"],
        ),
        "Elgato.WaveLink_",
        "App",
    ),
    program("camera-hub", "Elgato Camera Hub", &["Camera Hub.exe"]),
    program("goxlr", "GoXLR App", &["GoXLR App.exe"]),
    program(
        "nvidia-broadcast",
        "NVIDIA Broadcast",
        &["NVIDIA Broadcast UI.exe", "NVIDIA Broadcast.exe"],
    ),
    tray(
        program(
            "voicemod",
            "Voicemod",
            &["Voicemod.exe", "VoicemodDesktop.exe"],
        ),
        "--boot",
    ),
    fixed(program(
        "voicemeeter",
        "Voicemeeter",
        &["voicemeeter_x64.exe", "voicemeeter.exe"],
    )),
    fixed(program(
        "voicemeeter-banana",
        "Voicemeeter Banana",
        &["voicemeeterpro_x64.exe", "voicemeeterpro.exe"],
    )),
    fixed(program(
        "voicemeeter-potato",
        "Voicemeeter Potato",
        &["voicemeeter8x64.exe", "voicemeeter8.exe"],
    )),
    // Avatars
    steam(
        program("vtube-studio", "VTube Studio", &["VTube Studio.exe"]),
        1_325_860,
    ),
    steam(program("warudo", "Warudo", &["Warudo.exe"]), 2_079_120),
    program("vseeface", "VSeeFace", &["VSeeFace.exe"]),
    program("vnyan", "VNyan", &["VNyan.exe"]),
    program(
        "veadotube",
        "veadotube mini",
        &["veadotube mini.exe", "veadotube-mini.exe"],
    ),
    // Chat and music
    updater(
        tray(
            program("discord", "Discord", &["Discord.exe"]),
            "--start-minimized",
        ),
        "Discord",
    ),
    updater(
        tray(
            program("discord-ptb", "Discord PTB", &["DiscordPTB.exe"]),
            "--start-minimized",
        ),
        "DiscordPTB",
    ),
    updater(
        tray(
            program("discord-canary", "Discord Canary", &["DiscordCanary.exe"]),
            "--start-minimized",
        ),
        "DiscordCanary",
    ),
    program("chatterino", "Chatterino", &["chatterino.exe"]),
    store(
        program("spotify", "Spotify", &["Spotify.exe"]),
        "SpotifyAB.SpotifyMusic_",
        "Spotify",
    ),
];

pub fn find(id: &str) -> Option<&'static Program> {
    CATALOG.iter().find(|program| program.id == id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn every_program_is_once() {
        let ids: HashSet<_> = CATALOG.iter().map(|program| program.id).collect();
        assert_eq!(ids.len(), CATALOG.len());
        let files: Vec<_> = CATALOG
            .iter()
            .flat_map(|program| program.files)
            .map(|file| file.to_lowercase())
            .collect();
        for program in CATALOG {
            assert!(!program.files.is_empty());
            assert!(files.contains(&program.files[0].to_lowercase()));
        }
    }

    #[test]
    fn only_what_each_one_accepts() {
        let modes = |id| find(id).unwrap().modes();
        assert!(modes("obs").contains(&Mode::Tray));
        assert!(!modes("streamerbot").contains(&Mode::Tray));
        assert_eq!(modes("voicemeeter"), [Mode::Window, Mode::Minimized]);
    }
}
