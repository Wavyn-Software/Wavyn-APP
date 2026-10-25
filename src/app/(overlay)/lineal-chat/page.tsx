// src/app/(overlay)/lineal-chat/page.tsx

"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import useApplicationStatus from "@/hooks/useApplicationStatus";
import useFont from "@/hooks/useFont";
import useLinealChat from "@/hooks/useLinealChat";

import type { ChatMessage } from "@/shared/models/ChatMessage";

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
    const { messages, settings } = useLinealChat();
    const { status } = useApplicationStatus();

    const [displayMessages, setDisplayMessages] = useState<ChatMessage[]>([]);

    const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());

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
            const visibleIds = new Set(messages.map(message => message.id));

            const currentIds = new Set(current.map(message => message.id));

            const newMessages = messages.filter(message => !currentIds.has(message.id));

            const remainingMessages = current.filter(message => visibleIds.has(message.id));

            if (newMessages.length === 0) {
                if (remainingMessages.length === current.length) {
                    return current;
                }

                return remainingMessages;
            }

            return [...remainingMessages, ...newMessages];
        });
    }, [messages]);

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

        for (const message of messages) {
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
    }, [messages, settings.messageTimeout]);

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
                    {/*
                     * Los mensajes nuevos entran deslizándose desde la derecha (su
                     * propio ancho) mientras los anteriores se desplazan a la izquierda
                     * con la misma curva, como una cinta. Con "popLayout", los que
                     * caducan dejan su hueco al instante y el resto se recoloca suave.
                     */}
                    <AnimatePresence
                        initial={false}
                        mode="popLayout"
                    >
                        {displayMessages.map(message => {
                            const authorColor = getAuthorColor(message.user.color || "#000000", settings.backgroundColor);

                            return (
                                <motion.div
                                    key={message.id}
                                    className="lineal-chat-message"
                                    layout="position"
                                    initial={{
                                        opacity: 0,
                                        x: "100%"
                                    }}
                                    animate={{
                                        opacity: 1,
                                        x: 0
                                    }}
                                    exit={{
                                        opacity: 0,
                                        x: -24,
                                        transition: {
                                            duration: 0.2,
                                            ease: "easeIn"
                                        }
                                    }}
                                    transition={{
                                        duration: 0.4,
                                        ease: [0.22, 1, 0.36, 1]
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
