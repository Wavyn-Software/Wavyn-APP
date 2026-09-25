// src/app/(panel)/panel/multi-chat/page.tsx

"use client";

import { MessageSquareText, Trash2 } from "lucide-react";

import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";
import { siKick, siTwitch, siYoutube } from "simple-icons";

import AutosaveStatus from "@/components/Autosave/AutosaveStatus";
import WidgetModerationModal from "@/components/StreamElements/WidgetModerationModal";

import useApplicationStatus from "@/hooks/useApplicationStatus";
import useAutosaveStatus from "@/hooks/useAutosaveStatus";
import useMultiChatSettings from "@/hooks/useMultiChatSettings";

import { useEffect, useRef, useState } from "react";

import Loading from "@/components/Panel/Loading";

import useMultiChat from "@/hooks/useMultiChat";

import { getColorSimilarity, invertColor } from "@/utils/colors";

import { Platform } from "@/shared/platform/Platform";

function getAuthorColor(authorColor: string, backgroundColor: string) {
    const similarity = getColorSimilarity(authorColor, backgroundColor);

    // 75% o más de similitud → invertir.
    if (similarity >= 0.75) {
        return invertColor(authorColor);
    }

    return authorColor;
}

const PlatformBadge = ({ platform }: { platform: Platform }) => {
    switch (platform) {
        case Platform.Twitch:
            return (
                <div
                    className="platform-badge"
                    style={{ backgroundColor: `#${siTwitch.hex}` }}
                >
                    <SimpleIconComponent
                        icon={siTwitch}
                        color="#ffffff"
                        size={12}
                    />
                </div>
            );

        case Platform.Kick:
            return (
                <div
                    className="platform-badge"
                    style={{ backgroundColor: "#000000" }}
                >
                    <SimpleIconComponent
                        icon={siKick}
                        color={`#${siKick.hex}`}
                        size={12}
                    />
                </div>
            );

        case Platform.YouTube:
            return (
                <div
                    className="platform-badge"
                    style={{ backgroundColor: `#${siYoutube.hex}` }}
                >
                    <SimpleIconComponent
                        icon={siYoutube}
                        color="#ffffff"
                        size={12}
                    />
                </div>
            );

        default:
            return null;
    }
};

export default function MultiChatPanel() {
    const { status } = useApplicationStatus();

    const [widgetModalOpen, setWidgetModalOpen] = useState(false);

    const { settings, setSettings, loading, saving } = useMultiChatSettings();

    const { messages } = useMultiChat();

    const chatRef = useRef<HTMLDivElement>(null);

    const autosaveStatus = useAutosaveStatus(saving);

    useEffect(() => {
        const chat = chatRef.current;

        if (!chat) {
            return;
        }

        chat.scrollTop = chat.scrollHeight;
    }, [messages]);

    function changeChatPlatform(platform: keyof typeof settings.enableChats) {
        setSettings(current => ({
            ...current,
            enableChats: {
                ...current.enableChats,
                [platform]: !current.enableChats[platform]
            }
        }));
    }

    if (loading) {
        return (
            <main className="multi-chat-panel">
                <Loading message="Cargando configuración ..." />
            </main>
        );
    }

    return (
        <main className="multi-chat-panel">
            <header className="multi-chat-panel__header">
                <div className="multi-chat-panel__title">
                    <MessageSquareText size={17} />

                    <span>Multi-Chat</span>
                </div>

                <div className="multi-chat-panel__header-status">
                    <AutosaveStatus status={autosaveStatus} />
                </div>
            </header>

            <div className="multi-chat-panel__fields">
                <section className="multi-chat-panel__section">
                    <div className="multi-chat-panel__section-header">
                        <div>
                            <h2>Widget de moderación</h2>
                            <span>Configura el widget de moderación.</span>
                        </div>
                    </div>

                    <div className="multi-chat-panel__widget-moderation">
                        <button
                            type="button"
                            onClick={() => setWidgetModalOpen(true)}
                        >
                            Configurar widget de moderación
                        </button>
                    </div>
                </section>
                <section className="multi-chat-panel__section">
                    <div className="multi-chat-panel__section-header">
                        <div>
                            <h2>Plataformas</h2>
                            <span>Selecciona las plataformas que aparecerán en el chat.</span>
                        </div>
                    </div>

                    <div className="multi-chat-panel__platforms">
                        <button
                            type="button"
                            className={`chat-panel__platform ${
                                settings.enableChats.Twitch ? "multi-chat-panel__platform--active" : ""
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
                            className={`chat-panel__platform ${settings.enableChats.Kick ? "multi-chat-panel__platform--active" : ""}`}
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
                                settings.enableChats.YouTube ? "multi-chat-panel__platform--active" : ""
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

                <section
                    className="multi-chat-panel__section"
                    style={{ height: "100%" }}
                >
                    <div className="multi-chat-panel__section-header">
                        <div>
                            <h2>Chat</h2>
                        </div>
                    </div>

                    <div
                        ref={chatRef}
                        className="multi-chat-panel__chat"
                    >
                        {messages.map(message => (
                            <div
                                key={message.id}
                                className="multi-chat-panel__message"
                            >
                                <div className="multi-chat-panel__message-content">
                                    <div className="multi-chat-panel__author">
                                        <PlatformBadge platform={message.platform} />
                                        <div className="multi-chat-panel__separator" />
                                        {message.badges?.map(badge =>
                                            badge.imageUrl ? (
                                                <img
                                                    key={badge.id}
                                                    src={badge.imageUrl}
                                                    alt=""
                                                    className="multi-chat-panel__badge"
                                                />
                                            ) : null
                                        )}

                                        <strong
                                            className="multi-chat-panel__author-name"
                                            style={{
                                                color: getAuthorColor(message.user.color ?? "#000000", "#0e1623")
                                            }}
                                        >
                                            {message.user.displayName}
                                            {":"}
                                        </strong>
                                    </div>

                                    <div className="multi-chat-panel__message-text">
                                        {message.fragments?.map((fragment, index) => {
                                            if (fragment.type === "text") {
                                                return (
                                                    <span
                                                        key={`${fragment.id}-${index}`}
                                                        className="multi-chat-panel__fragment"
                                                    >
                                                        {fragment.text}
                                                    </span>
                                                );
                                            }

                                            if (fragment.type === "emote") {
                                                return (
                                                    <img
                                                        key={`${fragment.id}-${index}`}
                                                        className="multi-chat-panel__fragment multi-chat-panel__fragment--emote"
                                                        src={fragment.imageUrl}
                                                        alt={fragment.id}
                                                    />
                                                );
                                            }

                                            return null;
                                        })}
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    className="multi-chat-panel__message-delete"
                                    aria-label={`Eliminar mensaje de ${message.user.displayName}`}
                                    onClick={event => {
                                        event.stopPropagation();
                                    }}
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        ))}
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
