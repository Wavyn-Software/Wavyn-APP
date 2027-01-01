//! The commands of the box of the Multi Chat (/title, /slow 30, /ban user...): instead of being sent to the chat, they
//! are done with the API of each platform selected. The page reads the text (lib/chat/chatCommands.ts of Wavyn-Core)
//! and sends the command already read. What a platform doesn't let do from another app (the modes of the chat of
//! Kick, clearing it) is answered with its chat, to do it there.

use crate::i18n::tr;
use serde::Deserialize;
use serde_json::{Value, json};

use super::{KICK, TWITCH, chat, chat_cache, kick, settings, tts, twitch, viewer};

/// The colors of the announcements of Twitch.
const ANNOUNCEMENT_COLORS: [&str; 5] = ["primary", "blue", "green", "orange", "purple"];

/// A command already read (the `ChatCommand` of lib/chat/chatCommands.ts of Wavyn-Core).
#[derive(Debug, Deserialize, PartialEq)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Command {
    Title {
        text: String,
    },
    Category {
        text: String,
    },
    /// The settings of the chat of Twitch that change (twitch::chat_modes_patch).
    Modes {
        modes: Value,
    },
    Shield {
        active: bool,
    },
    Ban {
        user: String,
        reason: Option<String>,
    },
    Timeout {
        user: String,
        seconds: i64,
        reason: Option<String>,
    },
    Unban {
        user: String,
    },
    Clear,
    Announcement {
        color: String,
        text: String,
    },
    /// Without seconds, until the stream ends.
    Pin {
        seconds: Option<i64>,
        text: String,
    },
    Warn {
        user: String,
        reason: String,
    },
    Shoutout {
        channel: String,
    },
    Marker {
        note: Option<String>,
    },
    /// Seconds of the ad break.
    Commercial {
        length: i64,
    },
    Raid {
        channel: String,
    },
    Unraid,
    Vip {
        user: String,
        on: bool,
    },
    Mod {
        user: String,
        on: bool,
    },
    Clip,
    /// Read on the stream by the overlay of the text to speech.
    Say {
        text: String,
    },
}

/// What happened in a platform: `message` if it went well, `error` if not, and `link` to do it in its page.
fn done(platform: &str, message: impl Into<String>) -> Value {
    json!({ "platform": platform, "success": true, "message": message.into() })
}

fn failed(platform: &str, error: impl Into<String>) -> Value {
    json!({ "platform": platform, "success": false, "error": error.into() })
}

/// The popout chat of Kick, where its moderators do what its API doesn't let do.
/// The slug of the Kick channel (the one of its URLs): the name of the account in lowercase, with `-` instead of `_`.
/// The `channel` of the settings is the id of the channel in StreamElements, not its slug.
fn kick_slug(login: &str) -> String {
    login.to_lowercase().replace('_', "-")
}

/// The slug of the channel of the streamer.
pub fn own_kick_slug() -> Option<String> {
    settings::get(&settings::se_key(KICK, "login"))
        .filter(|c| !c.is_empty())
        .map(|login| kick_slug(&login))
}

fn kick_chat(what: &str) -> Value {
    let channel = own_kick_slug();
    let mut result = failed(
        KICK,
        tr!(
            "desktop.commands.kickDoesntLetOtherAppsItsChat",
            what = what
        ),
    );
    if let Some(channel) = channel {
        result["link"] = json!(format!("https://kick.com/popout/{channel}/chat"));
    }
    result
}

/// The id of a user of the chat by their name: from their messages, or else asked to the platform.
async fn user_id(platform: &str, name: &str) -> anyhow::Result<String> {
    if let Some(id) = chat_cache::id_of_name(platform, name) {
        return Ok(id);
    }
    let found = if platform == TWITCH {
        twitch::user_id_of(name).await?
    } else {
        let channel = settings::get(&settings::se_key(KICK, "channel")).unwrap_or_default();
        chat::kick_member(&channel, name)
            .await
            .ok()
            .and_then(|member| {
                member
                    .get("id")
                    .map(|id| super::js::string_or(Some(id), ""))
            })
            .filter(|id| !id.is_empty())
    };
    found.ok_or_else(|| anyhow::anyhow!(tr!("desktop.commands.userWasNotFound", name = name)))
}

/// The category of the platform with that name, or else the first one found.
async fn find_category(platform: &str, name: &str) -> anyhow::Result<(String, String)> {
    let found = if platform == TWITCH {
        twitch::search_categories(name).await?
    } else {
        kick::search_categories(name).await?
    };
    let text = |c: &Value, key: &str| {
        c.get(key)
            .map(|v| super::js::string_or(Some(v), ""))
            .unwrap_or_default()
    };
    let chosen = found
        .iter()
        .find(|c| text(c, "name").eq_ignore_ascii_case(name))
        .or_else(|| found.first())
        .ok_or_else(|| anyhow::anyhow!(tr!("desktop.commands.thereIsNoCategory", name = name)))?;
    Ok((text(chosen, "id"), text(chosen, "name")))
}

async fn run_on(platform: &str, command: &Command) -> Value {
    let kick = platform == KICK;
    let result: anyhow::Result<String> = match command {
        Command::Title { text: title } => {
            let changed = if kick {
                kick::update_stream_info(Some(title), None, None).await
            } else {
                twitch::update_stream_info(Some(title), None, None).await
            };
            changed.map(|_| tr!("desktop.commands.titleChanged").to_string())
        }
        Command::Category { text: name } => match find_category(platform, name).await {
            Ok((id, found)) => {
                let changed = if kick {
                    kick::update_stream_info(None, Some(&id), None).await
                } else {
                    twitch::update_stream_info(None, Some(&id), None).await
                };
                changed.map(|_| tr!("app.desktop.commands.category", found = found))
            }
            Err(e) => Err(e),
        },
        Command::Modes { modes: changes } => {
            if kick {
                return kick_chat(tr!("desktop.commands.changeTheChatModes"));
            }
            match twitch::chat_modes_patch(changes) {
                Ok(patch) => {
                    let result = twitch::update_chat_modes(patch.clone()).await;
                    if result.is_ok() {
                        for (action, seconds) in twitch::mode_actions(&patch) {
                            viewer::record_own_mode(action, seconds);
                        }
                    }
                    result.map(|_| tr!("desktop.commands.chatModeChanged").to_string())
                }
                Err(e) => Err(e),
            }
        }
        Command::Shield { active } => {
            if kick {
                return kick_chat(tr!("desktop.commands.turnOnShieldMode"));
            }
            let result = twitch::set_shield_mode(*active).await;
            if result.is_ok() && !twitch::receives_shield_mode() {
                viewer::record_own_mode(if *active { "shield" } else { "shieldoff" }, None);
            }
            result.map(|_| {
                if *active {
                    tr!("desktop.commands.shieldOn")
                } else {
                    tr!("desktop.commands.shieldOff")
                }
                .to_string()
            })
        }
        Command::Clear => {
            if kick {
                return kick_chat(tr!("desktop.commands.clearTheChat"));
            }
            twitch::clear_chat().await.map(|_| {
                viewer::record_own_mode("clear", None);
                tr!("desktop.commands.chatCleared").to_string()
            })
        }
        Command::Announcement { color, text } => {
            if !ANNOUNCEMENT_COLORS.contains(&color.as_str()) {
                return failed(
                    platform,
                    tr!("desktop.commands.thatAnnouncementColorDoesntExist"),
                );
            }
            if kick {
                // Kick has no announcements: it goes as a message
                kick::send_message(text, None)
                    .await
                    .map(|_| tr!("desktop.commands.kickHasNoAnnouncementsItWasSent").to_string())
            } else {
                twitch::send_announcement(text, color)
                    .await
                    .map(|_| tr!("desktop.commands.announcementSent").to_string())
            }
        }
        Command::Warn { .. }
        | Command::Shoutout { .. }
        | Command::Marker { .. }
        | Command::Raid { .. }
        | Command::Unraid
        | Command::Vip { .. }
        | Command::Mod { .. }
        | Command::Clip
            if kick =>
        {
            return kick_chat(tr!("desktop.commands.kickDoIt"));
        }
        Command::Warn { user, reason } => match user_id(platform, user).await {
            Ok(id) => {
                let result = twitch::warn_user(&id, reason).await;
                if result.is_ok() {
                    viewer::record_own(platform, "warn", &id, None, Some(reason));
                }
                result.map(|_| tr!("desktop.commands.warningSentTo", user = user))
            }
            Err(e) => Err(e),
        },
        Command::Shoutout { channel } => twitch::shoutout(channel)
            .await
            .map(|_| tr!("desktop.commands.shoutoutToSent", channel = channel)),
        Command::Marker { note } => twitch::create_marker(note.as_deref())
            .await
            .map(|_| tr!("desktop.commands.markerCreated").to_string()),
        Command::Commercial { length } if kick => {
            kick::start_ad_break(*length).await.map(|left| match left {
                Some(left) => tr!(
                    "desktop.commands.sAdBreakLeft",
                    length = length,
                    left = left
                ),
                None => tr!("desktop.commands.sAdBreak", length = length),
            })
        }
        Command::Commercial { length } => twitch::start_commercial(*length)
            .await
            .map(|_| tr!("desktop.commands.sAdBreak", length = length)),
        Command::Raid { channel } => twitch::start_raid(channel).await.map(|_| {
            tr!(
                "desktop.commands.raidToReadyItStartsIn90",
                channel = channel
            )
        }),
        Command::Unraid => twitch::cancel_raid()
            .await
            .map(|_| tr!("desktop.commands.raidCanceled").to_string()),
        Command::Vip { user, on } => match user_id(platform, user).await {
            Ok(id) => twitch::set_vip(&id, *on).await.map(|_| {
                if *on {
                    tr!("desktop.commands.vipOn", user = user)
                } else {
                    tr!("desktop.commands.vipOff", user = user)
                }
            }),
            Err(e) => Err(e),
        },
        Command::Mod { user, on } => match user_id(platform, user).await {
            Ok(id) => twitch::set_moderator(&id, *on).await.map(|_| {
                if *on {
                    tr!("desktop.commands.modOn", user = user)
                } else {
                    tr!("desktop.commands.modOff", user = user)
                }
            }),
            Err(e) => Err(e),
        },
        Command::Say { text } => {
            return match tts::say(platform, text) {
                Ok(()) => done(platform, tr!("desktop.commands.said")),
                Err(e) => failed(platform, e),
            };
        }
        Command::Clip => {
            return match twitch::create_clip().await {
                Ok(link) => {
                    // The clip exists, even if its address can't be sent
                    let message = match twitch::send_message(&link, None).await {
                        Ok(_) => tr!("desktop.commands.clipCreated"),
                        Err(_) => tr!("desktop.commands.clipNotSent"),
                    };
                    let mut result = done(platform, message);
                    result["link"] = json!(link);
                    result
                }
                Err(e) => failed(platform, e.to_string()),
            };
        }
        Command::Pin { seconds, text } => {
            if kick {
                return kick_chat(tr!("desktop.commands.pinMessages"));
            }
            twitch::send_pinned_message(text, seconds.map(|s| s as f64))
                .await
                .map(|_| tr!("desktop.commands.messageSentAndPinned").to_string())
        }
        Command::Ban { user, reason } => match user_id(platform, user).await {
            Ok(id) => {
                let result = if kick {
                    kick::suspend_user(&id, None, reason.as_deref()).await
                } else {
                    twitch::ban_user(&id, reason.as_deref()).await.map(|_| ())
                };
                if result.is_ok() {
                    viewer::record_own(platform, "ban", &id, None, reason.as_deref());
                }
                result.map(|_| tr!("desktop.commands.banned", user = user))
            }
            Err(e) => Err(e),
        },
        Command::Timeout {
            user,
            seconds,
            reason,
        } => match user_id(platform, user).await {
            Ok(id) => {
                // Kick counts it in minutes, from 1 to a week
                let minutes = ((*seconds + 59) / 60).clamp(1, 10_080);
                let result = if kick {
                    kick::suspend_user(&id, Some(minutes as f64), reason.as_deref()).await
                } else {
                    twitch::timeout_user(&id, *seconds as f64, reason.as_deref())
                        .await
                        .map(|_| ())
                };
                if result.is_ok() {
                    let seconds = if kick { minutes * 60 } else { *seconds };
                    viewer::record_own(platform, "timeout", &id, Some(seconds), reason.as_deref());
                }
                result.map(|_| tr!("desktop.commands.timedOut", user = user))
            }
            Err(e) => Err(e),
        },
        Command::Unban { user } => match user_id(platform, user).await {
            Ok(id) => {
                let result = if kick {
                    kick::unsuspend_user(&id).await
                } else {
                    twitch::unban_user(&id).await
                };
                if result.is_ok() {
                    viewer::record_own(platform, "unban", &id, None, None);
                }
                result.map(|_| tr!("desktop.commands.sSanctionRemoved", user = user))
            }
            Err(e) => Err(e),
        },
    };
    match result {
        Ok(message) => done(platform, message),
        Err(e) => {
            tracing::warn!("[Comandos] {platform}: {e:#}");
            failed(platform, e.to_string())
        }
    }
}

/// Runs a command in the chats given (Twitch, Kick): the result of each one.
pub async fn run(command: &Command, platforms: &[&str]) -> Result<Vec<Value>, String> {
    let platforms: Vec<&str> = platforms
        .iter()
        .copied()
        .filter(|p| *p == TWITCH || *p == KICK)
        .collect();
    if platforms.is_empty() {
        return Err(tr!("desktop.api.selectAtLeastOneChatTwitchOr").into());
    }
    // Read once, whatever the chats selected
    let platforms = match command {
        Command::Say { .. } => &platforms[..1],
        _ => &platforms[..],
    };
    Ok(futures_util::future::join_all(platforms.iter().map(|p| run_on(p, command))).await)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_commands_arrive_read() {
        let read = |value: Value| serde_json::from_value::<Command>(value).unwrap();
        assert_eq!(
            read(json!({ "kind": "title", "text": "Hola mundo" })),
            Command::Title {
                text: "Hola mundo".into()
            }
        );
        assert_eq!(
            read(json!({ "kind": "modes", "modes": { "slow": null } })),
            Command::Modes {
                modes: json!({ "slow": null })
            }
        );
        assert_eq!(
            read(json!({ "kind": "timeout", "user": "pepe", "seconds": 600 })),
            Command::Timeout {
                user: "pepe".into(),
                seconds: 600,
                reason: None
            }
        );
        assert_eq!(
            read(json!({ "kind": "pin", "text": "Sorteo" })),
            Command::Pin {
                seconds: None,
                text: "Sorteo".into()
            }
        );
        assert_eq!(read(json!({ "kind": "clip" })), Command::Clip);
        assert_eq!(
            read(json!({ "kind": "say", "text": "hola" })),
            Command::Say {
                text: "hola".into()
            }
        );
        assert!(serde_json::from_value::<Command>(json!({ "kind": "nada" })).is_err());
    }

    #[test]
    fn the_kick_slug_comes_from_the_name() {
        assert_eq!(kick_slug("Xto_Manuel"), "xto-manuel");
        assert_eq!(kick_slug("streamer"), "streamer");
    }
}
