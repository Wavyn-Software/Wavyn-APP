// src/app/(panel)/panel/chat/page.tsx

"use client";

import { siKick, siTwitch, siYoutube } from "simple-icons";

import AutosaveStatus from "@/components/Autosave/AutosaveStatus";
import ChatField, { ChatFontOptions } from "@/components/Chat/ChatField";
import WidgetModerationModal from "@/components/StreamElements/WidgetModerationModal";

import useSocket from "@/core/socket/useSocket";
import useApplicationStatus from "@/hooks/useApplicationStatus";
import useAutosaveStatus from "@/hooks/useAutosaveStatus";
import useChatSettings from "@/hooks/useChatSettings";

import { MessageType } from "@/shared/socket/MessageType";

import AlignmentBottons from "@/components/Panel/AlignmentBottons";
import { useState } from "react";

export default function ChatPanel() {
    const { send } = useSocket();

    const { status } = useApplicationStatus();

    const [widgetModalOpen, setWidgetModalOpen] = useState(false);

    const [userInputs, setUserInputs] = useState({
        Twitch: "",
        Kick: "",
        YouTube: ""
    });

    const { settings, setSettings, loading, saving } = useChatSettings({
        onSaved: savedSettings => {
            send({
                type: MessageType.ChatSettingsUpdated,
                data: savedSettings
            });
        }
    });

    const autosaveStatus = useAutosaveStatus(saving);

    function change<K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) {
        setSettings(current => ({
            ...current,
            [key]: value
        }));
    }

    function changeAuthorStyle(values: Partial<typeof settings.authorStyle>) {
        setSettings(current => ({
            ...current,
            authorStyle: {
                ...current.authorStyle,
                ...values
            }
        }));
    }

    function changeMessageStyle(values: Partial<typeof settings.messageStyle>) {
        setSettings(current => ({
            ...current,
            messageStyle: {
                ...current.messageStyle,
                ...values
            }
        }));
    }

    function changeChatPlatform(platform: keyof typeof settings.enableChats) {
        setSettings(current => ({
            ...current,
            enableChats: {
                ...current.enableChats,
                [platform]: !current.enableChats[platform]
            }
        }));
    }

    function changeEmote(emote: keyof typeof settings.enableEmote) {
        setSettings(current => ({
            ...current,
            enableEmote: {
                ...current.enableEmote,
                [emote]: !current.enableEmote[emote]
            }
        }));
    }

    function changeIgnoreCommands(platform: keyof typeof settings.ignoreCommands) {
        setSettings(current => ({
            ...current,
            ignoreCommands: {
                ...current.ignoreCommands,
                [platform]: !current.ignoreCommands[platform]
            }
        }));
    }

    function addIgnoredUser(platform: keyof typeof settings.ignoreUsers) {
        const username = userInputs[platform].trim();

        if (!username) {
            return;
        }

        const alreadyExists = settings.ignoreUsers[platform].some(user => user.toLowerCase() === username.toLowerCase());

        if (alreadyExists) {
            setUserInputs(current => ({
                ...current,
                [platform]: ""
            }));

            return;
        }

        setSettings(current => ({
            ...current,
            ignoreUsers: {
                ...current.ignoreUsers,
                [platform]: [...current.ignoreUsers[platform], username]
            }
        }));

        setUserInputs(current => ({
            ...current,
            [platform]: ""
        }));
    }

    function removeIgnoredUser(platform: keyof typeof settings.ignoreUsers, username: string) {
        setSettings(current => ({
            ...current,
            ignoreUsers: {
                ...current.ignoreUsers,
                [platform]: current.ignoreUsers[platform].filter(user => user !== username)
            }
        }));
    }

    if (loading) {
        return (
            <main className="chat-panel">
                <div className="chat-panel__loading">Cargando configuración...</div>
            </main>
        );
    }

    return (
        <main className="chat-panel">
            <header className="chat-panel__header">
                <div>
                    <span>Overlay</span>

                    <h1>Chat</h1>
                </div>

                <div className="chat-panel__header-status">
                    <AutosaveStatus status={autosaveStatus} />
                </div>
            </header>

            <div className="chat-panel__fields">
                <section className="chat-panel__section">
                    <div className="chat-panel__section-header">
                        <div>
                            <h2>Widget de moderación</h2>
                            <span>Configura el widget de moderación.</span>
                        </div>
                    </div>

                    <div className="chat-panel__widget-moderation">
                        <button
                            type="button"
                            onClick={() => setWidgetModalOpen(true)}
                        >
                            Configurar widget de moderación
                        </button>
                    </div>
                </section>
                <section className="chat-panel__section">
                    <div className="chat-panel__section-header">
                        <div>
                            <h2>Plataformas</h2>
                            <span>Selecciona las plataformas que aparecerán en el chat.</span>
                        </div>
                    </div>

                    <div className="chat-panel__platforms">
                        <button
                            type="button"
                            className={`chat-panel__platform ${
                                settings.enableChats.Twitch ? "chat-panel__platform--active" : ""
                            }`}
                            style={{ "--platform-color": `#${siTwitch.hex}` } as React.CSSProperties}
                            aria-pressed={settings.enableChats.Twitch}
                            onClick={() => changeChatPlatform("Twitch")}
                        >
                            <svg
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                                className="chat-panel__platform-icon"
                            >
                                <path d={siTwitch.path} />
                            </svg>

                            <span>Twitch</span>
                        </button>

                        <button
                            type="button"
                            className={`chat-panel__platform ${settings.enableChats.Kick ? "chat-panel__platform--active" : ""}`}
                            style={{ "--platform-color": `#${siKick.hex}` } as React.CSSProperties}
                            aria-pressed={settings.enableChats.Kick}
                            onClick={() => changeChatPlatform("Kick")}
                        >
                            <svg
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                                className="chat-panel__platform-icon"
                            >
                                <path d={siKick.path} />
                            </svg>

                            <span>Kick</span>
                        </button>

                        <button
                            type="button"
                            className={`chat-panel__platform ${
                                settings.enableChats.YouTube ? "chat-panel__platform--active" : ""
                            }`}
                            style={{ "--platform-color": `#${siYoutube.hex}` } as React.CSSProperties}
                            aria-pressed={settings.enableChats.YouTube}
                            onClick={() => changeChatPlatform("YouTube")}
                        >
                            <svg
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                                className="chat-panel__platform-icon"
                            >
                                <path d={siYoutube.path} />
                            </svg>

                            <span>YouTube</span>
                        </button>
                    </div>
                </section>

                <section className="chat-panel__section">
                    <div className="chat-panel__section-header">
                        <div>
                            <h2>Burbujas</h2>

                            <span>Configuración de las burbujas del chat.</span>
                        </div>
                    </div>

                    <div className="chat-panel__controls chat-panel__controls--colors">
                        <div>
                            <h3> Burbuja del broadcaster</h3>
                            <label className="chat-panel__control">
                                <span>Opacidad</span>
                                <div className="chat-panel__range">
                                    <input
                                        type="range"
                                        min="0"
                                        max="1"
                                        step="0.01"
                                        value={settings.broadcasterBubbleOpacity}
                                        onChange={event => change("broadcasterBubbleOpacity", Number(event.target.value))}
                                    />

                                    <div className="chat-panel__number">
                                        <input
                                            className="chat-panel__input"
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="1"
                                            value={Math.round(settings.broadcasterBubbleOpacity * 100)}
                                            onChange={event => {
                                                const value = Math.min(100, Math.max(0, Number(event.target.value)));

                                                change("broadcasterBubbleOpacity", value / 100);
                                            }}
                                        />
                                        <span>%</span>
                                    </div>
                                </div>
                            </label>

                            <label className="chat-panel__control">
                                <span>Color de la burbuja</span>

                                <div className="chat-panel__color">
                                    <input
                                        type="color"
                                        value={settings.broadcasterBubbleColor}
                                        onChange={event => change("broadcasterBubbleColor", event.target.value)}
                                    />

                                    <input
                                        className="chat-panel__input"
                                        type="text"
                                        value={settings.broadcasterBubbleColor}
                                        onChange={event => change("broadcasterBubbleColor", event.target.value)}
                                    />
                                </div>
                            </label>

                            <label className="chat-panel__control">
                                <span>Posición de la burbuja</span>

                                <AlignmentBottons
                                    value={settings.broadcasterBubblePosition}
                                    onChange={value => change("broadcasterBubblePosition", value)}
                                />
                            </label>
                        </div>

                        <div>
                            <h3> Burbuja de los usuarios</h3>
                            <label className="chat-panel__control">
                                <span>Opacidad</span>
                                <div className="chat-panel__range">
                                    <input
                                        type="range"
                                        min="0"
                                        max="1"
                                        step="0.01"
                                        value={settings.viewerBubbleOpacity}
                                        onChange={event => change("viewerBubbleOpacity", Number(event.target.value))}
                                    />

                                    <div className="chat-panel__number">
                                        <input
                                            className="chat-panel__input"
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="1"
                                            value={Math.round(settings.viewerBubbleOpacity * 100)}
                                            onChange={event => {
                                                const value = Math.min(100, Math.max(0, Number(event.target.value)));

                                                change("viewerBubbleOpacity", value / 100);
                                            }}
                                        />
                                        <span>%</span>
                                    </div>
                                </div>
                            </label>

                            <label className="chat-panel__control">
                                <span>Color de la burbuja</span>

                                <div className="chat-panel__color">
                                    <input
                                        type="color"
                                        value={settings.viewerBubbleColor}
                                        onChange={event => change("viewerBubbleColor", event.target.value)}
                                    />

                                    <input
                                        className="chat-panel__input"
                                        type="text"
                                        value={settings.viewerBubbleColor}
                                        onChange={event => change("viewerBubbleColor", event.target.value)}
                                    />
                                </div>
                            </label>

                            <label className="chat-panel__control">
                                <span>Posición de la burbuja</span>

                                <AlignmentBottons
                                    value={settings.viewerBubblePosition}
                                    onChange={value => change("viewerBubblePosition", value)}
                                />
                            </label>
                        </div>

                        <div>
                            <h3> Burbuja de los mensajes</h3>
                            <label className="chat-panel__control">
                                <span>Opacidad</span>
                                <div className="chat-panel__range">
                                    <input
                                        type="range"
                                        min="0"
                                        max="1"
                                        step="0.01"
                                        value={settings.messageBubbleOpacity}
                                        onChange={event => change("messageBubbleOpacity", Number(event.target.value))}
                                    />

                                    <div className="chat-panel__number">
                                        <input
                                            className="chat-panel__input"
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="1"
                                            value={Math.round(settings.messageBubbleOpacity * 100)}
                                            onChange={event => {
                                                const value = Math.min(100, Math.max(0, Number(event.target.value)));

                                                change("messageBubbleOpacity", value / 100);
                                            }}
                                        />
                                        <span>%</span>
                                    </div>
                                </div>
                            </label>

                            <label className="chat-panel__control">
                                <span>Color de la burbuja</span>

                                <div className="chat-panel__color">
                                    <input
                                        type="color"
                                        value={settings.messageBubbleColor}
                                        onChange={event => change("messageBubbleColor", event.target.value)}
                                    />

                                    <input
                                        className="chat-panel__input"
                                        type="text"
                                        value={settings.messageBubbleColor}
                                        onChange={event => change("messageBubbleColor", event.target.value)}
                                    />
                                </div>
                            </label>

                            <label className="chat-panel__control">
                                <span>Posición de la burbuja</span>

                                <AlignmentBottons
                                    value={settings.messageBubblePosition}
                                    onChange={value => change("messageBubblePosition", value)}
                                />
                            </label>
                        </div>
                    </div>
                </section>

                <section className="chat-panel__section">
                    <div className="chat-panel__section-header">
                        <div>
                            <h2>Eliminar mensajes después de un tiempo</h2>

                            <span>Establece el tiempo de vida de los mensajes. 0 = ∞ (no se elimina)</span>
                        </div>
                    </div>

                    <div className="chat-panel__controls chat-panel__controls--timeout">
                        <label className="chat-panel__control">
                            <span>Tiempo de vida de los mensajes</span>

                            <div className="chat-panel__number">
                                <input
                                    className="chat-panel__input"
                                    type="number"
                                    min="0"
                                    value={settings.messageTimeout}
                                    onChange={event => change("messageTimeout", Number(event.target.value))}
                                />
                                <span>segundos</span>
                            </div>
                        </label>
                    </div>
                </section>

                <ChatField title="Autor">
                    <ChatFontOptions
                        fontId={settings.authorStyle.fontId}
                        fontFamily={settings.authorStyle.fontFamily}
                        fontSize={settings.authorStyle.fontSize}
                        fontWeight={settings.authorStyle.fontWeight}
                        onFontChange={(fontId, fontFamily) =>
                            changeAuthorStyle({
                                fontId,
                                fontFamily
                            })
                        }
                        onFontSizeChange={fontSize =>
                            changeAuthorStyle({
                                fontSize
                            })
                        }
                        onFontWeightChange={fontWeight =>
                            changeAuthorStyle({
                                fontWeight
                            })
                        }
                    />
                </ChatField>

                <ChatField title="Mensaje">
                    <ChatFontOptions
                        fontId={settings.messageStyle.fontId}
                        fontFamily={settings.messageStyle.fontFamily}
                        fontSize={settings.messageStyle.fontSize}
                        fontWeight={settings.messageStyle.fontWeight}
                        onFontChange={(fontId, fontFamily) => {
                            changeMessageStyle({
                                fontId,
                                fontFamily
                            });
                        }}
                        onFontSizeChange={fontSize =>
                            changeMessageStyle({
                                fontSize
                            })
                        }
                        onFontWeightChange={fontWeight =>
                            changeMessageStyle({
                                fontWeight
                            })
                        }
                    />
                </ChatField>

                <section className="chat-panel__section">
                    <div className="chat-panel__section-header">
                        <div>
                            <h2>Imágenes</h2>
                            <span>Tamaño y fuentes de los emotes.</span>
                        </div>
                    </div>

                    <div className="chat-panel__controls">
                        <label className="chat-panel-switch">
                            <input
                                type="checkbox"
                                checked={settings.enableEmote["7TV"]}
                                onChange={() => changeEmote("7TV")}
                            />

                            <span className="chat-panel-switch__slider" />

                            <span>Usar emotes de 7TV</span>
                        </label>
                    </div>

                    <div className="chat-panel__controls chat-panel__controls--images">
                        <label className="chat-panel__control">
                            <span>Altura de los badges del broadcaster</span>

                            <div className="chat-panel__number">
                                <input
                                    className="chat-panel__input"
                                    type="number"
                                    min="1"
                                    value={settings.broadcasterBadgeHeight}
                                    onChange={event => change("broadcasterBadgeHeight", Number(event.target.value))}
                                />
                                <span>px</span>
                            </div>
                        </label>

                        <label className="chat-panel__control">
                            <span>Altura de los badges de los usuarios</span>

                            <div className="chat-panel__number">
                                <input
                                    className="chat-panel__input"
                                    type="number"
                                    min="1"
                                    value={settings.viewerBadgeHeight}
                                    onChange={event => change("viewerBadgeHeight", Number(event.target.value))}
                                />
                                <span>px</span>
                            </div>
                        </label>
                    </div>

                    <div className="chat-panel__controls chat-panel__controls--images">
                        <label className="chat-panel__control">
                            <span>Altura de los emotes en el mensaje</span>

                            <div className="chat-panel__number">
                                <input
                                    className="chat-panel__input"
                                    type="number"
                                    min="1"
                                    value={settings.imageHeight}
                                    onChange={event => change("imageHeight", Number(event.target.value))}
                                />
                                <span>px</span>
                            </div>
                        </label>

                        <label className="chat-panel__control">
                            <span>Altura de los emotes de solo emote</span>

                            <div className="chat-panel__number">
                                <input
                                    className="chat-panel__input"
                                    type="number"
                                    min="1"
                                    value={settings.emoteTypeImageHeight}
                                    onChange={event => change("emoteTypeImageHeight", Number(event.target.value))}
                                />
                                <span>px</span>
                            </div>
                        </label>
                    </div>
                </section>

                <section className="chat-panel__section">
                    <div className="chat-panel__section-header">
                        <div>
                            <h2>Mensajes</h2>

                            <span>Configura qué mensajes se muestran en cada plataforma.</span>
                        </div>
                    </div>

                    <div className="chat-panel__message-settings">
                        {/* Twitch */}
                        <div
                            className="chat-panel__message-platform"
                            style={{ "--platform-color": `#${siTwitch.hex}` } as React.CSSProperties}
                        >
                            <div className="chat-panel__message-platform-header">
                                <svg
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                    className="chat-panel__message-platform-icon"
                                >
                                    <path d={siTwitch.path} />
                                </svg>

                                <span>Twitch</span>
                            </div>

                            <label className="chat-panel-switch">
                                <input
                                    type="checkbox"
                                    checked={settings.ignoreCommands.Twitch}
                                    onChange={() => changeIgnoreCommands("Twitch")}
                                />

                                <span className="chat-panel-switch__slider" />

                                <span>Ignorar comandos</span>
                            </label>

                            <div className="chat-panel__ignored-users">
                                <span className="chat-panel__ignored-users-label">Usuarios ignorados</span>

                                <div className="chat-panel__ignored-users-add">
                                    <input
                                        type="text"
                                        value={userInputs.Twitch}
                                        placeholder="Nombre de usuario"
                                        onChange={event =>
                                            setUserInputs(current => ({
                                                ...current,
                                                Twitch: event.target.value
                                            }))
                                        }
                                        onKeyDown={event => {
                                            if (event.key === "Enter") {
                                                event.preventDefault();
                                                addIgnoredUser("Twitch");
                                            }
                                        }}
                                    />

                                    <button
                                        type="button"
                                        onClick={() => addIgnoredUser("Twitch")}
                                    >
                                        Añadir
                                    </button>
                                </div>

                                {settings.ignoreUsers.Twitch.length > 0 && (
                                    <div className="chat-panel__ignored-users-list">
                                        {settings.ignoreUsers.Twitch.map(username => (
                                            <div
                                                key={username}
                                                className="chat-panel__ignored-user"
                                            >
                                                <span>{username}</span>

                                                <button
                                                    type="button"
                                                    aria-label={`Eliminar ${username}`}
                                                    onClick={() => removeIgnoredUser("Twitch", username)}
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Kick */}
                        <div
                            className="chat-panel__message-platform"
                            style={{ "--platform-color": `#${siKick.hex}` } as React.CSSProperties}
                        >
                            <div className="chat-panel__message-platform-header">
                                <svg
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                    className="chat-panel__message-platform-icon"
                                >
                                    <path d={siKick.path} />
                                </svg>

                                <span>Kick</span>
                            </div>

                            <label className="chat-panel-switch">
                                <input
                                    type="checkbox"
                                    checked={settings.ignoreCommands.Kick}
                                    onChange={() => changeIgnoreCommands("Kick")}
                                />

                                <span className="chat-panel-switch__slider" />

                                <span>Ignorar comandos</span>
                            </label>

                            <div className="chat-panel__ignored-users">
                                <span className="chat-panel__ignored-users-label">Usuarios ignorados</span>

                                <div className="chat-panel__ignored-users-add">
                                    <input
                                        type="text"
                                        value={userInputs.Kick}
                                        placeholder="Nombre de usuario"
                                        onChange={event =>
                                            setUserInputs(current => ({
                                                ...current,
                                                Kick: event.target.value
                                            }))
                                        }
                                        onKeyDown={event => {
                                            if (event.key === "Enter") {
                                                event.preventDefault();
                                                addIgnoredUser("Kick");
                                            }
                                        }}
                                    />

                                    <button
                                        type="button"
                                        onClick={() => addIgnoredUser("Kick")}
                                    >
                                        Añadir
                                    </button>
                                </div>

                                {settings.ignoreUsers.Kick.length > 0 && (
                                    <div className="chat-panel__ignored-users-list">
                                        {settings.ignoreUsers.Kick.map(username => (
                                            <div
                                                key={username}
                                                className="chat-panel__ignored-user"
                                            >
                                                <span>{username}</span>

                                                <button
                                                    type="button"
                                                    aria-label={`Eliminar ${username}`}
                                                    onClick={() => removeIgnoredUser("Kick", username)}
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* YouTube */}
                        <div
                            className="chat-panel__message-platform"
                            style={{ "--platform-color": `#${siYoutube.hex}` } as React.CSSProperties}
                        >
                            <div className="chat-panel__message-platform-header">
                                <svg
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                    className="chat-panel__message-platform-icon"
                                >
                                    <path d={siYoutube.path} />
                                </svg>

                                <span>YouTube</span>
                            </div>

                            <label className="chat-panel-switch">
                                <input
                                    type="checkbox"
                                    checked={settings.ignoreCommands.YouTube}
                                    onChange={() => changeIgnoreCommands("YouTube")}
                                />

                                <span className="chat-panel-switch__slider" />

                                <span>Ignorar comandos</span>
                            </label>

                            <div className="chat-panel__ignored-users">
                                <span className="chat-panel__ignored-users-label">Usuarios ignorados</span>

                                <div className="chat-panel__ignored-users-add">
                                    <input
                                        type="text"
                                        value={userInputs.YouTube}
                                        placeholder="Nombre de usuario"
                                        onChange={event =>
                                            setUserInputs(current => ({
                                                ...current,
                                                YouTube: event.target.value
                                            }))
                                        }
                                        onKeyDown={event => {
                                            if (event.key === "Enter") {
                                                event.preventDefault();
                                                addIgnoredUser("YouTube");
                                            }
                                        }}
                                    />

                                    <button
                                        type="button"
                                        onClick={() => addIgnoredUser("YouTube")}
                                    >
                                        Añadir
                                    </button>
                                </div>

                                {settings.ignoreUsers.YouTube.length > 0 && (
                                    <div className="chat-panel__ignored-users-list">
                                        {settings.ignoreUsers.YouTube.map(username => (
                                            <div
                                                key={username}
                                                className="chat-panel__ignored-user"
                                            >
                                                <span>{username}</span>

                                                <button
                                                    type="button"
                                                    aria-label={`Eliminar ${username}`}
                                                    onClick={() => removeIgnoredUser("YouTube", username)}
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </section>
            </div>

            <WidgetModerationModal
                open={widgetModalOpen}
                onClose={() => setWidgetModalOpen(false)}
                status={status}
            />
        </main>
    );
}
