//! The commands of the box of the Multi Chat (/title, /slow 30, /ban user...): instead of being sent to the chat, they
//! are done with the API of each platform selected. The page reads the text (lib/chat/chatCommands.ts of Wavyn-Core)
//! and sends the command already read. What a platform doesn't let do from another app (the modes of the chat of
//! Kick, clearing it) is answered with its chat, to do it there.

use serde::Deserialize;
use serde_json::{Value, json};

use super::{KICK, TWITCH, chat, chat_cache, kick, settings, twitch, viewer};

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

fn kick_chat(what: &str) -> Value {
    let channel = settings::get(&settings::se_key(KICK, "login"))
        .filter(|c| !c.is_empty())
        .map(|login| kick_slug(&login));
    let mut result = failed(
        KICK,
        format!("Kick no deja {what} desde otras aplicaciones: se abre su chat."),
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
    found.ok_or_else(|| anyhow::anyhow!("No se ha encontrado al usuario {name}."))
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
        .ok_or_else(|| anyhow::anyhow!("No hay ninguna categoría «{name}»."))?;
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
            changed.map(|_| "Título cambiado.".to_string())
        }
        Command::Category { text: name } => match find_category(platform, name).await {
            Ok((id, found)) => {
                let changed = if kick {
                    kick::update_stream_info(None, Some(&id), None).await
                } else {
                    twitch::update_stream_info(None, Some(&id), None).await
                };
                changed.map(|_| format!("Categoría: {found}."))
            }
            Err(e) => Err(e),
        },
        Command::Modes { modes: changes } => {
            if kick {
                return kick_chat("cambiar los modos del chat");
            }
            match twitch::chat_modes_patch(changes) {
                Ok(patch) => {
                    let result = twitch::update_chat_modes(patch.clone()).await;
                    if result.is_ok() {
                        for (action, seconds) in twitch::mode_actions(&patch) {
                            viewer::record_own_mode(action, seconds);
                        }
                    }
                    result.map(|_| "Modo del chat cambiado.".to_string())
                }
                Err(e) => Err(e),
            }
        }
        Command::Shield { active } => {
            if kick {
                return kick_chat("activar el modo escudo");
            }
            let result = twitch::set_shield_mode(*active).await;
            if result.is_ok() && !twitch::receives_shield_mode() {
                viewer::record_own_mode(if *active { "shield" } else { "shieldoff" }, None);
            }
            result.map(|_| {
                format!(
                    "Modo escudo {}.",
                    if *active { "activado" } else { "desactivado" }
                )
            })
        }
        Command::Clear => {
            if kick {
                return kick_chat("vaciar el chat");
            }
            twitch::clear_chat().await.map(|_| {
                viewer::record_own_mode("clear", None);
                "Chat vaciado.".to_string()
            })
        }
        Command::Announcement { color, text } => {
            if !ANNOUNCEMENT_COLORS.contains(&color.as_str()) {
                return failed(platform, "Ese color de anuncio no existe.");
            }
            if kick {
                // Kick has no announcements: it goes as a message
                kick::send_message(text, None)
                    .await
                    .map(|_| "Kick no tiene anuncios: se ha enviado como mensaje.".to_string())
            } else {
                twitch::send_announcement(text, color)
                    .await
                    .map(|_| "Anuncio enviado.".to_string())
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
            return kick_chat("hacerlo");
        }
        Command::Warn { user, reason } => match user_id(platform, user).await {
            Ok(id) => {
                let result = twitch::warn_user(&id, reason).await;
                if result.is_ok() {
                    viewer::record_own(platform, "warn", &id, None, Some(reason));
                }
                result.map(|_| format!("Advertencia enviada a {user}."))
            }
            Err(e) => Err(e),
        },
        Command::Shoutout { channel } => twitch::shoutout(channel)
            .await
            .map(|_| format!("Recomendación de {channel} enviada.")),
        Command::Marker { note } => twitch::create_marker(note.as_deref())
            .await
            .map(|_| "Marcador creado.".to_string()),
        Command::Commercial { length } if kick => {
            kick::start_ad_break(*length).await.map(|left| match left {
                Some(left) => format!("Pausa publicitaria de {length} s. Quedan {left}."),
                None => format!("Pausa publicitaria de {length} s."),
            })
        }
        Command::Commercial { length } => twitch::start_commercial(*length)
            .await
            .map(|_| format!("Pausa publicitaria de {length} s.")),
        Command::Raid { channel } => twitch::start_raid(channel).await.map(|_| {
            format!("Raid a {channel} preparada: sale en 90 s o al confirmarla en Twitch.")
        }),
        Command::Unraid => twitch::cancel_raid()
            .await
            .map(|_| "Raid cancelada.".to_string()),
        Command::Vip { user, on } => match user_id(platform, user).await {
            Ok(id) => twitch::set_vip(&id, *on).await.map(|_| {
                if *on {
                    format!("{user} ahora es VIP.")
                } else {
                    format!("{user} ya no es VIP.")
                }
            }),
            Err(e) => Err(e),
        },
        Command::Mod { user, on } => match user_id(platform, user).await {
            Ok(id) => twitch::set_moderator(&id, *on).await.map(|_| {
                if *on {
                    format!("{user} ahora es moderador.")
                } else {
                    format!("{user} ya no es moderador.")
                }
            }),
            Err(e) => Err(e),
        },
        Command::Clip => {
            return match twitch::create_clip().await {
                Ok(link) => {
                    let mut result = done(platform, "Clip creado.");
                    result["link"] = json!(link);
                    result
                }
                Err(e) => failed(platform, e.to_string()),
            };
        }
        Command::Pin { seconds, text } => {
            if kick {
                return kick_chat("fijar mensajes");
            }
            twitch::send_pinned_message(text, seconds.map(|s| s as f64))
                .await
                .map(|_| "Mensaje enviado y fijado.".to_string())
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
                result.map(|_| format!("{user} baneado."))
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
                result.map(|_| format!("Timeout a {user}."))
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
                result.map(|_| format!("Sanción de {user} quitada."))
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
        return Err("Selecciona al menos un chat (Twitch o Kick).".into());
    }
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
        assert!(serde_json::from_value::<Command>(json!({ "kind": "nada" })).is_err());
    }

    #[test]
    fn the_kick_slug_comes_from_the_name() {
        assert_eq!(kick_slug("Xto_Manuel"), "xto-manuel");
        assert_eq!(kick_slug("streamer"), "streamer");
    }
}
