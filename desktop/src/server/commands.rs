//! The commands of the box of the Multi Chat (/title, /slow 30, /ban user...): instead of being sent to the chat, they
//! are done with the API of each platform selected. What a platform doesn't let do from another app (the modes of the
//! chat of Kick, clearing it) is answered with its chat, to do it there.

use serde_json::{Value, json};

use super::{KICK, TWITCH, chat, chat_cache, kick, settings, twitch, viewer};

/// A command already read.
#[derive(Debug, PartialEq)]
pub enum Command {
    Title(String),
    Category(String),
    /// The settings of the chat of Twitch that change (twitch::chat_modes_patch).
    Modes(Value),
    Shield(bool),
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
    Shoutout(String),
    Marker(Option<String>),
    /// Seconds of the ad break.
    Commercial(i64),
    Raid(String),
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

/// The color of an announcement by its name (also in Spanish).
fn announcement_color(word: &str) -> Option<&'static str> {
    Some(match word.to_lowercase().as_str() {
        "primary" | "principal" | "default" => "primary",
        "blue" | "azul" => "blue",
        "green" | "verde" => "green",
        "orange" | "naranja" => "orange",
        "purple" | "morado" | "púrpura" | "purpura" => "purple",
        _ => return None,
    })
}

const DEFAULT_SLOW: i64 = 30;
const DEFAULT_TIMEOUT: i64 = 600;

/// "30" (in the unit given), "30s", "10m", "2h", "1d", "1w", "3mo": seconds.
fn duration(text: &str, unit: i64) -> Option<i64> {
    let text = text.trim().to_lowercase();
    let split = text
        .find(|c: char| !c.is_ascii_digit())
        .unwrap_or(text.len());
    let (number, suffix) = text.split_at(split);
    let number: i64 = number.parse().ok()?;
    let seconds = match suffix {
        "" => unit,
        "s" => 1,
        "m" | "min" => 60,
        "h" => 3600,
        "d" => 86_400,
        "w" => 604_800,
        "mo" => 2_592_000,
        _ => return None,
    };
    number.checked_mul(seconds)
}

/// on / off of the commands like "/emotemode off" (without it, on).
fn switch(argument: Option<&str>) -> Result<bool, String> {
    match argument.map(str::to_lowercase).as_deref() {
        None | Some("on" | "si" | "sí" | "1" | "true") => Ok(true),
        Some("off" | "no" | "0" | "false") => Ok(false),
        Some(other) => Err(format!("«{other}» no es on ni off.")),
    }
}

fn mode(key: &str, on: bool) -> Command {
    Command::Modes(json!({ key: on }))
}

/// The user and the rest (the reason) of a command of moderation.
fn user_and_rest(rest: &str, usage: &str) -> Result<(String, Option<String>), String> {
    let mut parts = rest.splitn(2, char::is_whitespace);
    let user = parts
        .next()
        .map(|u| u.trim_start_matches('@'))
        .filter(|u| !u.is_empty())
        .ok_or_else(|| format!("Uso: {usage}"))?;
    let rest = parts.next().map(str::trim).filter(|r| !r.is_empty());
    Ok((user.to_string(), rest.map(String::from)))
}

/// Reads a command (the text starts with /). The names of Twitch, and on/off forms (/emotemode off).
pub fn parse(text: &str) -> Result<Command, String> {
    let text = text.trim().trim_start_matches('/');
    let (name, rest) = text
        .split_once(char::is_whitespace)
        .map(|(n, r)| (n, r.trim()))
        .unwrap_or((text, ""));
    let argument = Some(rest).filter(|r| !r.is_empty());
    let name = name.to_lowercase();
    Ok(match name.as_str() {
        "title" | "titulo" | "título" => match argument {
            Some(title) => Command::Title(title.to_string()),
            None => return Err("Uso: /title <título del directo>".into()),
        },
        "category" | "categoria" | "categoría" | "game" | "juego" => match argument {
            Some(category) => Command::Category(category.to_string()),
            None => return Err("Uso: /category <nombre de la categoría>".into()),
        },
        "slow" | "slowmode" => match argument.map(str::to_lowercase).as_deref() {
            Some("off" | "no" | "0") => Command::Modes(json!({ "slow": null })),
            None | Some("on") => Command::Modes(json!({ "slow": DEFAULT_SLOW })),
            Some(time) => Command::Modes(json!({
                "slow": duration(time, 1).ok_or("Uso: /slow [segundos] o /slow off")?
            })),
        },
        "slowoff" => Command::Modes(json!({ "slow": null })),
        "followers" | "followersmode" | "followmode" => {
            match argument.map(str::to_lowercase).as_deref() {
                Some("off" | "no") => Command::Modes(json!({ "followers": null })),
                None | Some("on") => Command::Modes(json!({ "followers": 0 })),
                Some(time) => Command::Modes(json!({
                    "followers": duration(time, 60).ok_or("Uso: /followers [10m, 1h, 1d...] o /followers off")? / 60
                })),
            }
        }
        "followersoff" => Command::Modes(json!({ "followers": null })),
        "subscribers" | "subs" | "submode" | "subscribersmode" | "subsmode" => {
            mode("subscribers", switch(argument)?)
        }
        "subscribersoff" | "subsoff" => mode("subscribers", false),
        "emoteonly" | "emotemode" | "emotesonly" | "emotes" => mode("emotes", switch(argument)?),
        "emoteonlyoff" | "emotesoff" => mode("emotes", false),
        "uniquechat" | "uniquemode" | "unique" | "r9kbeta" => mode("unique", switch(argument)?),
        "uniquechatoff" | "uniqueoff" | "r9kbetaoff" => mode("unique", false),
        "shield" | "shieldmode" => Command::Shield(switch(argument)?),
        "shieldoff" => Command::Shield(false),
        "ban" => {
            let (user, reason) = user_and_rest(rest, "/ban <usuario> [motivo]")?;
            Command::Ban { user, reason }
        }
        "timeout" | "to" => {
            let (user, rest) = user_and_rest(rest, "/timeout <usuario> [duración] [motivo]")?;
            // The duration is optional: if the next word isn't one, it is the start of the reason
            let (seconds, reason) = match rest
                .as_deref()
                .map(|r| r.split_once(' ').unwrap_or((r, "")))
            {
                Some((first, more)) if duration(first, 1).is_some() => (
                    duration(first, 1).unwrap_or(DEFAULT_TIMEOUT),
                    Some(more.trim())
                        .filter(|m| !m.is_empty())
                        .map(String::from),
                ),
                _ => (DEFAULT_TIMEOUT, rest),
            };
            Command::Timeout {
                user,
                seconds,
                reason,
            }
        }
        "unban" | "untimeout" => {
            let (user, _) = user_and_rest(rest, "/unban <usuario>")?;
            Command::Unban { user }
        }
        "clear" => Command::Clear,
        "warn" => {
            let (user, reason) = user_and_rest(rest, "/warn <usuario> <motivo>")?;
            let reason = reason.ok_or("Uso: /warn <usuario> <motivo>")?;
            Command::Warn { user, reason }
        }
        "shoutout" | "so" => Command::Shoutout(user_and_rest(rest, "/shoutout <canal>")?.0),
        "marker" | "marcador" => Command::Marker(argument.map(String::from)),
        "commercial" | "ad" | "ads" | "anuncios" => match argument {
            None => Command::Commercial(30),
            Some(time) => Command::Commercial(
                duration(time, 1).ok_or("Uso: /commercial [30, 60, 90, 120, 150 o 180]")?,
            ),
        },
        "raid" => Command::Raid(user_and_rest(rest, "/raid <canal>")?.0),
        "unraid" => Command::Unraid,
        "vip" | "unvip" => Command::Vip {
            user: user_and_rest(rest, &format!("/{name} <usuario>"))?.0,
            on: name == "vip",
        },
        "mod" | "unmod" => Command::Mod {
            user: user_and_rest(rest, &format!("/{name} <usuario>"))?.0,
            on: name == "mod",
        },
        "clip" => Command::Clip,
        "pin" | "fijar" => {
            // The duration needs its unit (30s, 5m): a number alone is the start of the message
            let (seconds, text) = match rest.split_once(char::is_whitespace) {
                Some((first, more))
                    if first.ends_with(|c: char| c.is_ascii_alphabetic())
                        && duration(first, 1).is_some() =>
                {
                    (duration(first, 1), more.trim())
                }
                _ => (None, rest),
            };
            if text.is_empty() {
                return Err("Uso: /pin [30s…30m] <mensaje>".into());
            }
            Command::Pin {
                seconds,
                text: text.into(),
            }
        }
        "announcement" | "announce" | "anuncio" => {
            // The color is optional: if the first word isn't one, it is part of the message
            let (color, text) = match rest.split_once(char::is_whitespace) {
                Some((first, more)) if announcement_color(first).is_some() => {
                    (announcement_color(first).unwrap_or("primary"), more.trim())
                }
                _ if announcement_color(rest).is_some() => {
                    (announcement_color(rest).unwrap_or("primary"), "")
                }
                _ => ("primary", rest),
            };
            if text.is_empty() {
                return Err("Uso: /announcement [blue|green|orange|purple] <mensaje>".into());
            }
            Command::Announcement {
                color: color.into(),
                text: text.into(),
            }
        }
        // As in Twitch: /announceblue, /announcegreen...
        name if name.starts_with("announce") && announcement_color(&name[8..]).is_some() => {
            if rest.is_empty() {
                return Err(format!("Uso: /{name} <mensaje>"));
            }
            Command::Announcement {
                color: announcement_color(&name[8..]).unwrap_or("primary").into(),
                text: rest.into(),
            }
        }
        _ => {
            return Err(format!(
                "El comando /{name} no existe. Escribe / para ver los comandos."
            ));
        }
    })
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
        Command::Title(title) => {
            let changed = if kick {
                kick::update_stream_info(Some(title), None, None).await
            } else {
                twitch::update_stream_info(Some(title), None, None).await
            };
            changed.map(|_| "Título cambiado.".to_string())
        }
        Command::Category(name) => match find_category(platform, name).await {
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
        Command::Modes(changes) => {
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
        Command::Shield(active) => {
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
        | Command::Shoutout(_)
        | Command::Marker(_)
        | Command::Raid(_)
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
        Command::Shoutout(channel) => twitch::shoutout(channel)
            .await
            .map(|_| format!("Recomendación de {channel} enviada.")),
        Command::Marker(note) => twitch::create_marker(note.as_deref())
            .await
            .map(|_| "Marcador creado.".to_string()),
        Command::Commercial(length) if kick => {
            kick::start_ad_break(*length).await.map(|left| match left {
                Some(left) => format!("Pausa publicitaria de {length} s. Quedan {left}."),
                None => format!("Pausa publicitaria de {length} s."),
            })
        }
        Command::Commercial(length) => twitch::start_commercial(*length)
            .await
            .map(|_| format!("Pausa publicitaria de {length} s.")),
        Command::Raid(channel) => twitch::start_raid(channel).await.map(|_| {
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
pub async fn run(text: &str, platforms: &[&str]) -> Result<Vec<Value>, String> {
    let command = parse(text)?;
    let platforms: Vec<&str> = platforms
        .iter()
        .copied()
        .filter(|p| *p == TWITCH || *p == KICK)
        .collect();
    if platforms.is_empty() {
        return Err("Selecciona al menos un chat (Twitch o Kick).".into());
    }
    Ok(futures_util::future::join_all(platforms.iter().map(|p| run_on(p, &command))).await)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn durations() {
        assert_eq!(duration("30", 1), Some(30));
        assert_eq!(duration("10", 60), Some(600));
        assert_eq!(duration("10m", 1), Some(600));
        assert_eq!(duration("1D", 1), Some(86_400));
        assert_eq!(duration("3mo", 1), Some(7_776_000));
        assert_eq!(duration("spam", 1), None);
        assert_eq!(duration("10x", 1), None);
    }

    #[test]
    fn the_commands_are_read() {
        assert_eq!(
            parse("/title  Hola mundo ").unwrap(),
            Command::Title("Hola mundo".into())
        );
        assert_eq!(
            parse("/game Just Chatting").unwrap(),
            Command::Category("Just Chatting".into())
        );
        assert_eq!(
            parse("/emotemode off").unwrap(),
            Command::Modes(json!({ "emotes": false }))
        );
        assert_eq!(
            parse("/EMOTEONLY").unwrap(),
            Command::Modes(json!({ "emotes": true }))
        );
        assert_eq!(
            parse("/slow").unwrap(),
            Command::Modes(json!({ "slow": 30 }))
        );
        assert_eq!(
            parse("/slow 10").unwrap(),
            Command::Modes(json!({ "slow": 10 }))
        );
        assert_eq!(
            parse("/slow off").unwrap(),
            Command::Modes(json!({ "slow": null }))
        );
        assert_eq!(
            parse("/followers 1h").unwrap(),
            Command::Modes(json!({ "followers": 60 }))
        );
        assert_eq!(
            parse("/followers 10").unwrap(),
            Command::Modes(json!({ "followers": 10 }))
        );
        assert_eq!(parse("/shieldmode on").unwrap(), Command::Shield(true));
        assert_eq!(
            parse("/timeout @Pepe 10m por spam").unwrap(),
            Command::Timeout {
                user: "Pepe".into(),
                seconds: 600,
                reason: Some("por spam".into())
            }
        );
        assert_eq!(
            parse("/timeout pepe spam").unwrap(),
            Command::Timeout {
                user: "pepe".into(),
                seconds: 600,
                reason: Some("spam".into())
            }
        );
        assert_eq!(
            parse("/ban pepe").unwrap(),
            Command::Ban {
                user: "pepe".into(),
                reason: None
            }
        );
        assert_eq!(
            parse("/announcement blue Hola a todos").unwrap(),
            Command::Announcement {
                color: "blue".into(),
                text: "Hola a todos".into()
            }
        );
        assert_eq!(
            parse("/announcement Azulejos").unwrap(),
            Command::Announcement {
                color: "primary".into(),
                text: "Azulejos".into()
            }
        );
        assert_eq!(
            parse("/announcegreen hola").unwrap(),
            Command::Announcement {
                color: "green".into(),
                text: "hola".into()
            }
        );
        assert!(parse("/announcement purple").is_err());
        assert_eq!(
            parse("/pin 5m Sorteo a las 22:00").unwrap(),
            Command::Pin {
                seconds: Some(300),
                text: "Sorteo a las 22:00".into()
            }
        );
        assert_eq!(
            parse("/pin 2 cosas").unwrap(),
            Command::Pin {
                seconds: None,
                text: "2 cosas".into()
            }
        );
        assert!(parse("/pin").is_err());
        assert_eq!(
            parse("/warn pepe para ya").unwrap(),
            Command::Warn {
                user: "pepe".into(),
                reason: "para ya".into()
            }
        );
        assert!(parse("/warn pepe").is_err());
        assert_eq!(
            parse("/so @Amigo").unwrap(),
            Command::Shoutout("Amigo".into())
        );
        assert_eq!(parse("/marker").unwrap(), Command::Marker(None));
        assert_eq!(parse("/commercial 1m").unwrap(), Command::Commercial(60));
        assert_eq!(parse("/ad").unwrap(), Command::Commercial(30));
        assert_eq!(
            parse("/unvip pepe").unwrap(),
            Command::Vip {
                user: "pepe".into(),
                on: false
            }
        );
        assert_eq!(
            parse("/mod pepe").unwrap(),
            Command::Mod {
                user: "pepe".into(),
                on: true
            }
        );
        assert_eq!(parse("/clip").unwrap(), Command::Clip);
        assert!(parse("/title").is_err());
        assert!(parse("/ban").is_err());
        assert!(parse("/emotemode quizá").is_err());
        assert!(parse("/nada").is_err());
    }

    #[test]
    fn the_kick_slug_comes_from_the_name() {
        assert_eq!(kick_slug("Xto_Manuel"), "xto-manuel");
        assert_eq!(kick_slug("streamer"), "streamer");
    }
}
