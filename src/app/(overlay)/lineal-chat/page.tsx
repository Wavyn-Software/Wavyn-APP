// src/app/(overlay)/lineal-chat/page.tsx

"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";

import useEvent from "@/core/events/useEvent";
import useApplicationStatus from "@/hooks/useApplicationStatus";
import useFont from "@/hooks/useFont";
import useLinealChat from "@/hooks/useLinealChat";
import useLinealChatSettings from "@/hooks/useLinealChatSettings";

import type { ChatMessage } from "@/shared/models/ChatMessage";
import type { LinealChatOverlaySettings } from "@/shared/models/LinealChatOverlaySettings";
import { MessageType } from "@/shared/socket/MessageType";

import { getColorSimilarity, invertColor } from "@/utils/colors";

function getAuthorColor(authorColor: string, backgroundColor: string) {
    const similarity = getColorSimilarity(authorColor, backgroundColor);

    // 75% o más de similitud → invertir.
    if (similarity >= 0.75) {
        return invertColor(authorColor);
    }

    return authorColor;
}

export default function LinealChatOverlay() {
    const { messages } = useLinealChat();

    const { settings, updateFromServer } = useLinealChatSettings();
    const { status } = useApplicationStatus();

    const [displayMessages, setDisplayMessages] = useState<ChatMessage[]>([]);

    const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());

    useEvent<LinealChatOverlaySettings>(MessageType.LinealChatSettingsUpdated, updatedSettings => {
        updateFromServer(updatedSettings);
    });

    useFont({
        id: settings.authorStyle.fontId,
        family: settings.authorStyle.fontFamily,
        weight: settings.authorStyle.fontWeight
    });

    useFont({
        id: settings.messageStyle.fontId,
        family: settings.messageStyle.fontFamily,
        weight: settings.messageStyle.fontWeight
    });

    const visibleMessages = useMemo(() => {
        return messages.filter(message => {
            const platform = message.platform;

            if (!platform) {
                return true;
            }

            const platformKey = (() => {
                switch (platform) {
                    case "twitch":
                        return "Twitch";

                    case "kick":
                        return "Kick";

                    case "youtube":
                        return "YouTube";

                    default:
                        return null;
                }
            })();

            if (!platformKey) {
                return true;
            }

            // Ignorar chats según la plataforma.
            if (!settings.enableChats[platformKey]) {
                return false;
            }

            // Ignorar comandos según la plataforma.
            if (settings.ignoreCommands[platformKey]) {
                const text = message.fragments
                    ?.map(fragment => fragment.text ?? "")
                    .join("")
                    .trim();

                if (text?.startsWith("!")) {
                    return false;
                }
            }

            // Ignorar usuarios según la plataforma.
            const ignoredUsers: string[] = settings.ignoreUsers[platformKey];

            const username = message.user.displayName?.toLowerCase();

            if (username && ignoredUsers.some(user => user.toLowerCase() === username)) {
                return false;
            }

            return true;
        });
    }, [messages, settings.enableChats, settings.ignoreCommands, settings.ignoreUsers]);

    /*
     * Sincronizamos la lista visual con los mensajes visibles.
     *
     * Los mensajes nuevos entran por la derecha.
     * Los mensajes que desaparecen de la caché dejan de mostrarse.
     *
     * Nunca eliminamos mensajes mediante useLinealChat().
     */
    useEffect(() => {
        setDisplayMessages(current => {
            const visibleIds = new Set(visibleMessages.map(message => message.id));

            const currentIds = new Set(current.map(message => message.id));

            const newMessages = visibleMessages.filter(message => !currentIds.has(message.id));

            const remainingMessages = current.filter(message => visibleIds.has(message.id));

            if (newMessages.length === 0) {
                if (remainingMessages.length === current.length) {
                    return current;
                }

                return remainingMessages;
            }

            return [...remainingMessages, ...newMessages];
        });
    }, [visibleMessages]);

    /*
     * Gestionamos el messageTimeout.
     *
     * messageTimeout = 0 → los mensajes no caducan.
     */
    useEffect(() => {
        if (settings.messageTimeout <= 0) {
            return;
        }

        const timeout = settings.messageTimeout * 1000;

        for (const message of visibleMessages) {
            if (timersRef.current.has(message.id)) {
                continue;
            }

            const timer = setTimeout(() => {
                setDisplayMessages(current => current.filter(currentMessage => currentMessage.id !== message.id));

                timersRef.current.delete(message.id);
            }, timeout);

            timersRef.current.set(message.id, timer);
        }

        return () => {
            for (const timer of timersRef.current.values()) {
                clearTimeout(timer);
            }

            timersRef.current.clear();
        };
    }, [visibleMessages, settings.messageTimeout]);

    /*
     * Limpiamos los temporizadores de mensajes
     * que ya no existen en la caché.
     */
    useEffect(() => {
        const messageIds = new Set(messages.map(message => message.id));

        for (const [id, timer] of timersRef.current) {
            if (!messageIds.has(id)) {
                clearTimeout(timer);
                timersRef.current.delete(id);
            }
        }
    }, [messages]);

    /*
     * Limpieza final de temporizadores.
     */
    useEffect(() => {
        return () => {
            for (const timer of timersRef.current.values()) {
                clearTimeout(timer);
            }

            timersRef.current.clear();
        };
    }, []);

    const moderationWidgets = [
        {
            platform: "twitch",
            url: status?.streamElements.twitch.widgetModeration?.url
        },
        {
            platform: "kick",
            url: status?.streamElements.kick.widgetModeration?.url
        },
        {
            platform: "youtube",
            url: status?.streamElements.youtube.widgetModeration?.url
        }
    ].filter(
        (
            widget
        ): widget is {
            platform: string;
            url: string;
        } => Boolean(widget.url)
    );

    return (
        <main className="overlay-root lineal-chat">
            {moderationWidgets.map(widget => (
                <iframe
                    key={widget.platform}
                    src={widget.url}
                    title={`StreamElements moderation widget - ${widget.platform}`}
                    aria-hidden="true"
                    tabIndex={-1}
                    className="lineal-chat-moderation-widget"
                />
            ))}

            <div
                className={`lineal-chat-container lineal-chat-position-${settings.backgroundPosition}`}
                style={{
                    height: `${settings.backgroundHeight}px`
                }}
            >
                <div
                    className="lineal-chat-background"
                    style={{
                        backgroundColor: settings.backgroundColor,
                        opacity: settings.backgroundOpacity
                    }}
                />

                <div className="lineal-chat-messages">
                    <AnimatePresence initial={false}>
                        {displayMessages.map(message => {
                            const authorColor = getAuthorColor(message.user.color || "#000000", settings.backgroundColor);

                            return (
                                <motion.div
                                    key={message.id}
                                    className="lineal-chat-message"
                                    layout
                                    initial={{
                                        opacity: 0,
                                        x: 30,
                                        scale: 0.96
                                    }}
                                    animate={{
                                        opacity: 1,
                                        x: 0,
                                        scale: 1
                                    }}
                                    exit={{
                                        opacity: 0,
                                        x: -30,
                                        scale: 0.96
                                    }}
                                    transition={{
                                        layout: {
                                            duration: 0.35,
                                            ease: "easeOut"
                                        },
                                        opacity: {
                                            duration: 0.25,
                                            ease: "easeOut"
                                        },
                                        scale: {
                                            duration: 0.25,
                                            ease: "easeOut"
                                        },
                                        x: {
                                            duration: 0.35,
                                            ease: "easeOut"
                                        }
                                    }}
                                >
                                    <div className="lineal-chat-author">
                                        {message.badges?.map(badge =>
                                            badge.imageUrl ? (
                                                <img
                                                    key={badge.id}
                                                    src={badge.imageUrl}
                                                    alt=""
                                                    className="lineal-chat-badge"
                                                    style={{
                                                        height: `${settings.authorStyle.fontSize}px`
                                                    }}
                                                />
                                            ) : null
                                        )}

                                        <strong
                                            style={{
                                                color: authorColor,
                                                fontSize: `${settings.authorStyle.fontSize}px`,
                                                lineHeight: `${settings.authorStyle.fontSize + 4}px`,
                                                fontFamily: settings.authorStyle.fontFamily,
                                                fontWeight: settings.authorStyle.fontWeight
                                            }}
                                        >
                                            {message.user.displayName}
                                            {": "}
                                        </strong>
                                    </div>

                                    <div
                                        className="lineal-chat-message-content"
                                        style={{
                                            fontSize: `${settings.messageStyle.fontSize}px`,
                                            lineHeight: `${settings.messageStyle.fontSize + 4}px`,
                                            fontFamily: settings.messageStyle.fontFamily,
                                            fontWeight: settings.messageStyle.fontWeight,
                                            color: settings.messageStyle.fontColor
                                        }}
                                    >
                                        {message.fragments?.map((fragment, index) =>
                                            fragment.type === "emote" ? (
                                                <img
                                                    key={`${message.id}-fragment-${index}`}
                                                    src={fragment.imageUrl}
                                                    alt={fragment.text ?? ""}
                                                    title={fragment.text ?? undefined}
                                                    className="lineal-chat-emote"
                                                    style={{
                                                        height: `${settings.imageHeight}px`
                                                    }}
                                                />
                                            ) : (
                                                <span key={`${message.id}-fragment-${index}`}>{fragment.text}</span>
                                            )
                                        )}
                                    </div>
                                </motion.div>
                            );
                        })}
                    </AnimatePresence>
                </div>
            </div>
        </main>
    );
}
