// src/app/(panel)/panel/chat/page.tsx

"use client";

import { Broom, MessageCircle } from "lucide-react";

import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";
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

import Loading from "@/components/Panel/Loading";
import NumberInput from "@/components/Panel/NumberInput";
import ResetButton from "@/components/Panel/ResetButton";
import { DEFAULT_CHAT_OVERLAY_SETTINGS } from "@/shared/models/ChatOverlaySettings";
import useChat from "@/hooks/useChat";

export default function ChatPanel() {
    const { send } = useSocket();

    const { status } = useApplicationStatus();

    const { clear } = useChat();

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

    function changeFont(type: "author" | "message", fontId: string, fontFamily: string, fontWeights: number[]) {
        setSettings(current => {
            const fontWeight = fontWeights.includes(
                type === "author" ? current.authorStyle.fontWeight : current.messageStyle.fontWeight
            )
                ? type === "author"
                    ? current.authorStyle.fontWeight
                    : current.messageStyle.fontWeight
                : (fontWeights[0] ?? 400);

            if (type === "author") {
                return {
                    ...current,
                    authorStyle: {
                        ...current.authorStyle,
                        fontId,
                        fontFamily,
                        fontWeight
                    }
                };
            }

            return {
                ...current,
                messageStyle: {
                    ...current.messageStyle,
                    fontId,
                    fontFamily,
                    fontWeight
                }
            };
        });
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

    function clearIgnoredUsers(platform: keyof typeof settings.ignoreUsers) {
        setSettings(current => ({
            ...current,
            ignoreUsers: {
                ...current.ignoreUsers,
                [platform]: []
            }
        }));
    }

    if (loading) {
        return (
            <main className="chat-panel">
                <Loading message="Cargando configuración..." />
            </main>
        );
    }

    return (
        <main className="chat-panel">
            <header className="chat-panel__header">
                <div className="alert-panel__title">
                    <MessageCircle size={17} />

                    <span>Chat</span>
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
                            <SimpleIconComponent
                                icon={siTwitch}
                                size={24}
                                color={settings.enableChats.Twitch ? `#${siTwitch.hex}` : "#69778d"}
                            />

                            <span>Twitch</span>
                        </button>

                        <button
                            type="button"
                            className={`chat-panel__platform ${settings.enableChats.Kick ? "chat-panel__platform--active" : ""}`}
                            style={{ "--platform-color": `#${siKick.hex}` } as React.CSSProperties}
                            aria-pressed={settings.enableChats.Kick}
                            onClick={() => changeChatPlatform("Kick")}
                        >
                            <SimpleIconComponent
                                icon={siKick}
                                size={24}
                                color={settings.enableChats.Kick ? `#${siKick.hex}` : "#69778d"}
                            />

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
                            <SimpleIconComponent
                                icon={siYoutube}
                                size={24}
                                color={settings.enableChats.YouTube ? `#${siYoutube.hex}` : "#69778d"}
                            />

                            <span>YouTube</span>
                        </button>
                    </div>
                </section>

                <div className="chat-panel__clear">
                    <button
                        type="button"
                        onClick={() => clear()}
                    >
                        <Broom size={15} />
                        Limpiar chat
                        <span>Esto no elimina los mensajes del stream, solo del overlay</span>
                    </button>
                </div>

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
                                <div className="chat-panel__range-with-reset">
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
                                            <NumberInput
                                                className="chat-panel__input"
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
                                        <ResetButton
                                            value={settings.broadcasterBubbleOpacity}
                                            defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.broadcasterBubbleOpacity}
                                            onReset={() =>
                                                change(
                                                    "broadcasterBubbleOpacity",
                                                    DEFAULT_CHAT_OVERLAY_SETTINGS.broadcasterBubbleOpacity
                                                )
                                            }
                                        />
                                    </div>
                                </div>
                            </label>

                            <label className="chat-panel__control">
                                <span>Color de la burbuja</span>

                                <div className="chat-panel__color-with-reset">
                                    <div className="chat-panel__color">
                                        <input
                                            type="color"
                                            value={settings.broadcasterBubbleColor.toUpperCase()}
                                            onChange={event => change("broadcasterBubbleColor", event.target.value.toUpperCase())}
                                        />

                                        <input
                                            className="chat-panel__input"
                                            type="text"
                                            value={settings.broadcasterBubbleColor.toUpperCase()}
                                            onChange={event => change("broadcasterBubbleColor", event.target.value.toUpperCase())}
                                        />
                                    </div>
                                    <ResetButton
                                        value={settings.broadcasterBubbleColor}
                                        defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.broadcasterBubbleColor}
                                        onReset={() =>
                                            change("broadcasterBubbleColor", DEFAULT_CHAT_OVERLAY_SETTINGS.broadcasterBubbleColor)
                                        }
                                    />
                                </div>
                            </label>

                            <label className="chat-panel__control">
                                <span>Posición de la burbuja</span>

                                <div className="chat-panel__alignment-with-reset">
                                    <AlignmentBottons
                                        value={settings.broadcasterBubblePosition}
                                        onChange={value => change("broadcasterBubblePosition", value)}
                                    />
                                    <ResetButton
                                        value={settings.broadcasterBubblePosition}
                                        defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.broadcasterBubblePosition}
                                        onReset={() =>
                                            change(
                                                "broadcasterBubblePosition",
                                                DEFAULT_CHAT_OVERLAY_SETTINGS.broadcasterBubblePosition
                                            )
                                        }
                                    />
                                </div>
                            </label>
                        </div>

                        <div>
                            <h3> Burbuja de los usuarios</h3>
                            <label className="chat-panel__control">
                                <span>Opacidad</span>
                                <div className="chat-panel__range-with-reset">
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
                                            <NumberInput
                                                className="chat-panel__input"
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
                                        <ResetButton
                                            value={settings.viewerBubbleOpacity}
                                            defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.viewerBubbleOpacity}
                                            onReset={() =>
                                                change("viewerBubbleOpacity", DEFAULT_CHAT_OVERLAY_SETTINGS.viewerBubbleOpacity)
                                            }
                                        />
                                    </div>
                                </div>
                            </label>

                            <label className="chat-panel__control">
                                <span>Color de la burbuja</span>

                                <div className="chat-panel__color-with-reset">
                                    <div className="chat-panel__color">
                                        <input
                                            type="color"
                                            value={settings.viewerBubbleColor.toUpperCase()}
                                            onChange={event => change("viewerBubbleColor", event.target.value.toUpperCase())}
                                        />

                                        <input
                                            className="chat-panel__input"
                                            type="text"
                                            value={settings.viewerBubbleColor.toUpperCase()}
                                            onChange={event => change("viewerBubbleColor", event.target.value.toUpperCase())}
                                        />
                                    </div>
                                    <ResetButton
                                        value={settings.viewerBubbleColor}
                                        defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.viewerBubbleColor}
                                        onReset={() =>
                                            change("viewerBubbleColor", DEFAULT_CHAT_OVERLAY_SETTINGS.viewerBubbleColor)
                                        }
                                    />
                                </div>
                            </label>

                            <label className="chat-panel__control">
                                <span>Posición de la burbuja</span>

                                <div className="chat-panel__alignment-with-reset">
                                    <AlignmentBottons
                                        value={settings.viewerBubblePosition}
                                        onChange={value => change("viewerBubblePosition", value)}
                                    />
                                    <ResetButton
                                        value={settings.viewerBubblePosition}
                                        defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.viewerBubblePosition}
                                        onReset={() =>
                                            change("viewerBubblePosition", DEFAULT_CHAT_OVERLAY_SETTINGS.viewerBubblePosition)
                                        }
                                    />
                                </div>
                            </label>
                        </div>

                        <div>
                            <h3> Burbuja de los mensajes</h3>
                            <label className="chat-panel__control">
                                <span>Opacidad</span>
                                <div className="chat-panel__range-with-reset">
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
                                            <NumberInput
                                                className="chat-panel__input"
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
                                        <ResetButton
                                            value={settings.messageBubbleOpacity}
                                            defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.messageBubbleOpacity}
                                            onReset={() =>
                                                change("messageBubbleOpacity", DEFAULT_CHAT_OVERLAY_SETTINGS.messageBubbleOpacity)
                                            }
                                        />
                                    </div>
                                </div>
                            </label>

                            <label className="chat-panel__control">
                                <span>Color de la burbuja</span>

                                <div className="chat-panel__color-with-reset">
                                    <div className="chat-panel__color">
                                        <input
                                            type="color"
                                            value={settings.messageBubbleColor.toUpperCase()}
                                            onChange={event => change("messageBubbleColor", event.target.value.toUpperCase())}
                                        />

                                        <input
                                            className="chat-panel__input"
                                            type="text"
                                            value={settings.messageBubbleColor.toUpperCase()}
                                            onChange={event => change("messageBubbleColor", event.target.value.toUpperCase())}
                                        />
                                    </div>
                                    <ResetButton
                                        value={settings.messageBubbleColor}
                                        defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.messageBubbleColor}
                                        onReset={() =>
                                            change("messageBubbleColor", DEFAULT_CHAT_OVERLAY_SETTINGS.messageBubbleColor)
                                        }
                                    />
                                </div>
                            </label>

                            <label className="chat-panel__control">
                                <span>Posición de la burbuja</span>

                                <div className="chat-panel__alignment-with-reset">
                                    <AlignmentBottons
                                        value={settings.messageBubblePosition}
                                        onChange={value => change("messageBubblePosition", value)}
                                    />
                                    <ResetButton
                                        value={settings.messageBubblePosition}
                                        defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.messageBubblePosition}
                                        onReset={() =>
                                            change("messageBubblePosition", DEFAULT_CHAT_OVERLAY_SETTINGS.messageBubblePosition)
                                        }
                                    />
                                </div>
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

                            <div className="chat-panel__number-with-reset">
                                <div className="chat-panel__number">
                                    <NumberInput
                                        className="chat-panel__input"
                                        min="0"
                                        value={settings.messageTimeout}
                                        onChange={event => change("messageTimeout", Number(event.target.value))}
                                    />

                                    <span>segundos</span>
                                </div>

                                <ResetButton
                                    value={settings.messageTimeout}
                                    defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.messageTimeout}
                                    onReset={() => change("messageTimeout", DEFAULT_CHAT_OVERLAY_SETTINGS.messageTimeout)}
                                />
                            </div>
                        </label>
                    </div>
                </section>

                <div className="chat-panel__font-with-reset">
                    <ChatField
                        title="Autor"
                        headerAction={
                            <ResetButton
                                value={settings.authorStyle}
                                defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.authorStyle}
                                onReset={() => changeAuthorStyle(DEFAULT_CHAT_OVERLAY_SETTINGS.authorStyle)}
                            />
                        }
                    >
                        <ChatFontOptions
                            fontId={settings.authorStyle.fontId}
                            fontFamily={settings.authorStyle.fontFamily}
                            fontSize={settings.authorStyle.fontSize}
                            fontWeight={settings.authorStyle.fontWeight}
                            onFontChange={(fontId, fontFamily, fontWeights) =>
                                changeFont("author", fontId, fontFamily, fontWeights)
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
                </div>

                <div className="chat-panel__font-with-reset">
                    <ChatField
                        title="Mensaje"
                        headerAction={
                            <ResetButton
                                value={{
                                    fontId: settings.messageStyle.fontId,
                                    fontFamily: settings.messageStyle.fontFamily,
                                    fontSize: settings.messageStyle.fontSize,
                                    fontWeight: settings.messageStyle.fontWeight
                                }}
                                defaultValue={{
                                    fontId: DEFAULT_CHAT_OVERLAY_SETTINGS.messageStyle.fontId,
                                    fontFamily: DEFAULT_CHAT_OVERLAY_SETTINGS.messageStyle.fontFamily,
                                    fontSize: DEFAULT_CHAT_OVERLAY_SETTINGS.messageStyle.fontSize,
                                    fontWeight: DEFAULT_CHAT_OVERLAY_SETTINGS.messageStyle.fontWeight
                                }}
                                onReset={() =>
                                    changeMessageStyle({
                                        fontId: DEFAULT_CHAT_OVERLAY_SETTINGS.messageStyle.fontId,
                                        fontFamily: DEFAULT_CHAT_OVERLAY_SETTINGS.messageStyle.fontFamily,
                                        fontSize: DEFAULT_CHAT_OVERLAY_SETTINGS.messageStyle.fontSize,
                                        fontWeight: DEFAULT_CHAT_OVERLAY_SETTINGS.messageStyle.fontWeight
                                    })
                                }
                            />
                        }
                    >
                        <ChatFontOptions
                            fontId={settings.messageStyle.fontId}
                            fontFamily={settings.messageStyle.fontFamily}
                            fontSize={settings.messageStyle.fontSize}
                            fontWeight={settings.messageStyle.fontWeight}
                            onFontChange={(fontId, fontFamily, fontWeights) => {
                                changeFont("message", fontId, fontFamily, fontWeights);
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
                </div>

                <section className="chat-panel__section">
                    <div className="chat-panel__section-header">
                        <div>
                            <h2>Imágenes</h2>
                            <span>Tamaño y fuentes de los emotes.</span>
                        </div>
                    </div>

                    <div className="chat-panel__controls chat-panel__controls--images">
                        <div className="chat-panel__switch-with-reset">
                            <label className="chat-panel-switch">
                                <input
                                    type="checkbox"
                                    checked={settings.enableEmote["7TV"]}
                                    onChange={() => changeEmote("7TV")}
                                />
                                <span className="chat-panel-switch__slider" />
                                <span>Usar emotes de 7TV</span>
                            </label>
                            <ResetButton
                                value={settings.enableEmote["7TV"]}
                                defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.enableEmote["7TV"]}
                                onReset={() => changeEmote("7TV")}
                            />
                        </div>
                    </div>

                    <div className="chat-panel__controls chat-panel__controls--images">
                        <label className="chat-panel__control">
                            <span>Altura de los badges del broadcaster</span>

                            <div className="chat-panel__number-with-reset">
                                <div className="chat-panel__number">
                                    <NumberInput
                                        className="chat-panel__input"
                                        min="1"
                                        value={settings.broadcasterBadgeHeight}
                                        onChange={event => change("broadcasterBadgeHeight", Number(event.target.value))}
                                    />
                                    <span>px</span>
                                </div>
                                <ResetButton
                                    value={settings.broadcasterBadgeHeight}
                                    defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.broadcasterBadgeHeight}
                                    onReset={() =>
                                        change("broadcasterBadgeHeight", DEFAULT_CHAT_OVERLAY_SETTINGS.broadcasterBadgeHeight)
                                    }
                                />
                            </div>
                        </label>

                        <label className="chat-panel__control">
                            <span>Altura de los badges de los usuarios</span>

                            <div className="chat-panel__number-with-reset">
                                <div className="chat-panel__number">
                                    <NumberInput
                                        className="chat-panel__input"
                                        min="1"
                                        value={settings.viewerBadgeHeight}
                                        onChange={event => change("viewerBadgeHeight", Number(event.target.value))}
                                    />
                                    <span>px</span>
                                </div>
                                <ResetButton
                                    value={settings.viewerBadgeHeight}
                                    defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.viewerBadgeHeight}
                                    onReset={() => change("viewerBadgeHeight", DEFAULT_CHAT_OVERLAY_SETTINGS.viewerBadgeHeight)}
                                />
                            </div>
                        </label>
                    </div>

                    <div className="chat-panel__controls chat-panel__controls--images">
                        <label className="chat-panel__control">
                            <span>Altura de los emotes en el mensaje</span>

                            <div className="chat-panel__number-with-reset">
                                <div className="chat-panel__number">
                                    <NumberInput
                                        className="chat-panel__input"
                                        min="1"
                                        value={settings.imageHeight}
                                        onChange={event => change("imageHeight", Number(event.target.value))}
                                    />
                                    <span>px</span>
                                </div>
                                <ResetButton
                                    value={settings.imageHeight}
                                    defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.imageHeight}
                                    onReset={() => change("imageHeight", DEFAULT_CHAT_OVERLAY_SETTINGS.imageHeight)}
                                />
                            </div>
                        </label>

                        <label className="chat-panel__control">
                            <span>Altura de los emotes de solo emote</span>

                            <div className="chat-panel__number-with-reset">
                                <div className="chat-panel__number">
                                    <NumberInput
                                        className="chat-panel__input"
                                        min="1"
                                        value={settings.emoteTypeImageHeight}
                                        onChange={event => change("emoteTypeImageHeight", Number(event.target.value))}
                                    />
                                    <span>px</span>
                                </div>
                                <ResetButton
                                    value={settings.emoteTypeImageHeight}
                                    defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.emoteTypeImageHeight}
                                    onReset={() =>
                                        change("emoteTypeImageHeight", DEFAULT_CHAT_OVERLAY_SETTINGS.emoteTypeImageHeight)
                                    }
                                />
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
                                <SimpleIconComponent
                                    icon={siTwitch}
                                    size={20}
                                />

                                <span>Twitch</span>
                            </div>

                            <div className="chat-panel__switch-with-reset">
                                <label className="chat-panel-switch">
                                    <input
                                        type="checkbox"
                                        checked={settings.ignoreCommands.Twitch}
                                        onChange={() => changeIgnoreCommands("Twitch")}
                                    />
                                    <span className="chat-panel-switch__slider" />
                                    <span>Ignorar comandos</span>
                                </label>
                                <ResetButton value={settings.ignoreCommands.Twitch} defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.ignoreCommands.Twitch} onReset={() => changeIgnoreCommands("Twitch")} />
                            </div>

                            <div className="chat-panel__ignored-users">
                                <div className="chat-panel__ignored-users-header">
                                    <span className="chat-panel__ignored-users-label">Usuarios ignorados</span>
                                    <ResetButton
                                        value={settings.ignoreUsers.Twitch}
                                        defaultValue={[]}
                                        onReset={() => clearIgnoredUsers("Twitch")}
                                        label="Vaciar usuarios ignorados"
                                    />
                                </div>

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
                                <SimpleIconComponent
                                    icon={siKick}
                                    size={20}
                                />

                                <span>Kick</span>
                            </div>

                            <div className="chat-panel__switch-with-reset">
                                <label className="chat-panel-switch">
                                    <input
                                        type="checkbox"
                                        checked={settings.ignoreCommands.Kick}
                                        onChange={() => changeIgnoreCommands("Kick")}
                                    />
                                    <span className="chat-panel-switch__slider" />
                                    <span>Ignorar comandos</span>
                                </label>
                                <ResetButton value={settings.ignoreCommands.Kick} defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.ignoreCommands.Kick} onReset={() => changeIgnoreCommands("Kick")} />
                            </div>

                            <div className="chat-panel__ignored-users">
                                <div className="chat-panel__ignored-users-header">
                                    <span className="chat-panel__ignored-users-label">Usuarios ignorados</span>
                                    <ResetButton
                                        value={settings.ignoreUsers.Kick}
                                        defaultValue={[]}
                                        onReset={() => clearIgnoredUsers("Kick")}
                                        label="Vaciar usuarios ignorados"
                                    />
                                </div>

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
                                <SimpleIconComponent
                                    icon={siYoutube}
                                    size={20}
                                />

                                <span>YouTube</span>
                            </div>

                            <div className="chat-panel__switch-with-reset">
                                <label className="chat-panel-switch">
                                    <input
                                        type="checkbox"
                                        checked={settings.ignoreCommands.YouTube}
                                        onChange={() => changeIgnoreCommands("YouTube")}
                                    />
                                    <span className="chat-panel-switch__slider" />
                                    <span>Ignorar comandos</span>
                                </label>
                                <ResetButton value={settings.ignoreCommands.YouTube} defaultValue={DEFAULT_CHAT_OVERLAY_SETTINGS.ignoreCommands.YouTube} onReset={() => changeIgnoreCommands("YouTube")} />
                            </div>

                            <div className="chat-panel__ignored-users">
                                <div className="chat-panel__ignored-users-header">
                                    <span className="chat-panel__ignored-users-label">Usuarios ignorados</span>
                                    <ResetButton
                                        value={settings.ignoreUsers.YouTube}
                                        defaultValue={[]}
                                        onReset={() => clearIgnoredUsers("YouTube")}
                                        label="Vaciar usuarios ignorados"
                                    />
                                </div>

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
