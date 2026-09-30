// src/app/(overlay)/chat/page.tsx

"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Bubble, BubbleContent } from "@/components/ui/bubble";

import useApplicationStatus from "@/hooks/useApplicationStatus";
import useChat from "@/hooks/useChat";
import useChatSettings from "@/hooks/useChatSettings";

import useEvent from "@/core/events/useEvent";

import type { ChatMessage } from "@/shared/models/ChatMessage";
import type { ChatOverlaySettings } from "@/shared/models/ChatOverlaySettings";
import { MessageType } from "@/shared/socket/MessageType";

import useFont from "@/hooks/useFont";

import { getColorSimilarity, invertColor } from "@/utils/colors";

const EXIT_THRESHOLD = 10;

function getAuthorColor(authorColor: string, backgroundColor: string) {
    const similarity = getColorSimilarity(authorColor, backgroundColor);

    // 75% o más de similitud → invertir.
    if (similarity >= 0.75) {
        return invertColor(authorColor);
    }

    return authorColor;
}

export default function ChatOverlay() {
    const { messages } = useChat();

    const { settings, updateFromServer } = useChatSettings();
    const { status } = useApplicationStatus();

    const [displayMessages, setDisplayMessages] = useState<ChatMessage[]>([]);

    const hiddenMessageIds = useRef(new Set<string>());

    useEvent<ChatOverlaySettings>(MessageType.ChatSettingsUpdated, updatedSettings => {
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

    const containerRef = useRef<HTMLDivElement>(null);

    const messageRefs = useRef(new Map<string, HTMLDivElement>());

    const displayMessagesRef = useRef<ChatMessage[]>([]);

    useEffect(() => {
        displayMessagesRef.current = displayMessages;
    }, [displayMessages]);

    const setMessageRef = useCallback((id: string, element: HTMLDivElement | null) => {
        if (element) {
            messageRefs.current.set(id, element);
        } else {
            messageRefs.current.delete(id);
        }
    }, []);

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
    }, [messages, settings.ignoreCommands, settings.ignoreUsers]);

    /*
     * Sincronizamos los mensajes nuevos con la lista
     * que se está mostrando.
     *
     * Los mensajes que están en hiddenMessageIds no
     * vuelven a entrar aunque sigan existiendo en la caché.
     */
    useEffect(() => {
        setDisplayMessages(current => {
            const currentIds = new Set(current.map(message => message.id));

            const newMessages = visibleMessages.filter(
                message => !currentIds.has(message.id) && !hiddenMessageIds.current.has(message.id)
            );

            if (newMessages.length === 0) {
                return current;
            }

            const nextMessages = [...current, ...newMessages];

            displayMessagesRef.current = nextMessages;

            return nextMessages;
        });
    }, [visibleMessages]);

    /*
     * Si un mensaje desaparece realmente de messages
     * (por moderación, clear, etc.), también lo quitamos
     * de la lista visual.
     *
     * Esto NO ocurre cuando simplemente sale por arriba,
     * porque en ese caso sigue existiendo en messages.
     */
    useEffect(() => {
        const messageIds = new Set(visibleMessages.map(message => message.id));

        setDisplayMessages(current => {
            const nextMessages = current.filter(
                message => messageIds.has(message.id) || hiddenMessageIds.current.has(message.id)
            );

            if (nextMessages.length === current.length) {
                return current;
            }

            displayMessagesRef.current = nextMessages;

            return nextMessages;
        });
    }, [visibleMessages]);

    /*
     * Limpieza de IDs que ya no existen en la caché.
     *
     * Esto evita que hiddenMessageIds crezca
     * indefinidamente durante una sesión.
     */
    useEffect(() => {
        const messageIds = new Set(messages.map(message => message.id));

        for (const id of hiddenMessageIds.current) {
            if (!messageIds.has(id)) {
                hiddenMessageIds.current.delete(id);
            }
        }
    }, [messages]);

    /*
     * Detectar cuándo un mensaje sale por la parte superior.
     *
     * Solo se elimina de displayMessages.
     * NO se toca useChat() ni la caché.
     */
    useEffect(() => {
        let animationFrame = 0;
        let running = true;

        const checkPositions = () => {
            if (!running) {
                return;
            }

            const container = containerRef.current;

            if (container) {
                const containerRect = container.getBoundingClientRect();

                const topLimit = containerRect.top;

                const messagesToHide: string[] = [];

                for (const message of displayMessagesRef.current) {
                    const element = messageRefs.current.get(message.id);

                    if (!element) {
                        continue;
                    }

                    const rect = element.getBoundingClientRect();

                    if (rect.top <= topLimit + EXIT_THRESHOLD) {
                        messagesToHide.push(message.id);
                    }
                }

                if (messagesToHide.length > 0) {
                    for (const id of messagesToHide) {
                        hiddenMessageIds.current.add(id);
                    }

                    const idsToHide = new Set(messagesToHide);

                    setDisplayMessages(current => {
                        const nextMessages = current.filter(message => !idsToHide.has(message.id));

                        displayMessagesRef.current = nextMessages;

                        return nextMessages;
                    });
                }
            }

            animationFrame = requestAnimationFrame(checkPositions);
        };

        animationFrame = requestAnimationFrame(checkPositions);

        return () => {
            running = false;

            cancelAnimationFrame(animationFrame);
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

    const Position = (position: "left" | "center" | "right" = "left") => {
        switch (position) {
            case "left":
                return "flex-start";

            case "center":
                return "center";

            case "right":
                return "flex-end";

            default:
                return "flex-start";
        }
    };

    return (
        <main className="overlay-root chat">
            {moderationWidgets.map(widget => (
                <iframe
                    key={widget.platform}
                    src={widget.url}
                    title={`StreamElements moderation widget - ${widget.platform}`}
                    aria-hidden="true"
                    tabIndex={-1}
                    className="chat-moderation-widget"
                />
            ))}

            <div
                ref={containerRef}
                className="chat-messages"
            >
                <AnimatePresence initial={false}>
                    {displayMessages.map(message => {
                        const bubbleBackgroundColor = message.isBroadcaster
                            ? settings.broadcasterBubbleColor
                            : settings.viewerBubbleColor;

                        const authorColor = getAuthorColor(message.user.color || "#000000", bubbleBackgroundColor);

                        return (
                            <motion.div
                                key={message.id}
                                ref={element => {
                                    setMessageRef(message.id, element);
                                }}
                                className="chat-message"
                                style={{
                                    alignItems: Position(settings.messageBubblePosition)
                                }}
                                layout
                                initial={{
                                    opacity: 0,
                                    y: 30,
                                    scale: 0.96
                                }}
                                animate={{
                                    opacity: 1,
                                    y: 0,
                                    scale: 1
                                }}
                                exit={{
                                    opacity: 0,
                                    scale: 0.92
                                }}
                                transition={{
                                    layout: {
                                        duration: 0.35,
                                        ease: "easeOut"
                                    },
                                    opacity: {
                                        duration: 0.3,
                                        ease: "easeOut"
                                    },
                                    scale: {
                                        duration: 0.3,
                                        ease: "easeOut"
                                    },
                                    y: {
                                        duration: 0.35,
                                        ease: "easeOut"
                                    }
                                }}
                            >
                                <div
                                    className="chat-bubbles"
                                    style={{
                                        alignItems: Position(
                                            message.isBroadcaster
                                                ? settings.broadcasterBubblePosition
                                                : settings.viewerBubblePosition
                                        )
                                    }}
                                >
                                    <Bubble
                                        variant="secondary"
                                        className="chat-bubble chat-author-bubble"
                                        style={{
                                            opacity: message.isBroadcaster
                                                ? settings.broadcasterBubbleOpacity
                                                : settings.viewerBubbleOpacity,
                                            zIndex: 1
                                        }}
                                    >
                                        <BubbleContent
                                            className="chat-bubble-content"
                                            style={{
                                                backgroundColor: bubbleBackgroundColor
                                            }}
                                        >
                                            <div className="chat-author">
                                                {message.badges?.map(badge =>
                                                    badge.imageUrl ? (
                                                        <img
                                                            key={badge.id}
                                                            src={badge.imageUrl}
                                                            alt=""
                                                            className="chat-badge"
                                                            style={{
                                                                height: message.isBroadcaster
                                                                    ? `${settings.broadcasterBadgeHeight}px`
                                                                    : `${settings.viewerBadgeHeight}px`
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
                                                </strong>
                                            </div>
                                        </BubbleContent>
                                    </Bubble>

                                    <Bubble
                                        variant="secondary"
                                        className="chat-bubble chat-message-bubble"
                                        style={{
                                            opacity: message.isBroadcaster
                                                ? settings.broadcasterBubbleOpacity
                                                : settings.viewerBubbleOpacity,
                                            marginTop: "-5px",
                                            zIndex: -1
                                        }}
                                    >
                                        <BubbleContent
                                            className="chat-bubble-content"
                                            style={{
                                                backgroundColor: settings.messageBubbleColor
                                            }}
                                        >
                                            <div
                                                className="chat-message-content"
                                                style={{
                                                    fontSize: `${settings.messageStyle.fontSize}px`,
                                                    lineHeight: `${settings.messageStyle.fontSize + 4}px`,
                                                    fontFamily: settings.messageStyle.fontFamily,
                                                    fontWeight: settings.messageStyle.fontWeight,
                                                    color: settings.messageStyle.fontColor,
                                                    paddingTop: message.isEmoteType ? "5px" : "0px",
                                                    justifyContent: message.isEmoteType ? "center" : "flex-start"
                                                }}
                                            >
                                                {message.fragments?.map((fragment, index) =>
                                                    fragment.type === "emote" ? (
                                                        <img
                                                            key={`${message.id}-fragment-${index}`}
                                                            src={fragment.imageUrl}
                                                            alt={fragment.text ?? ""}
                                                            title={fragment.text ?? undefined}
                                                            className="chat-emote"
                                                            style={{
                                                                height: message.isEmoteType
                                                                    ? `${settings.emoteTypeImageHeight}px`
                                                                    : `${settings.imageHeight}px`
                                                            }}
                                                        />
                                                    ) : (
                                                        <span key={`${message.id}-fragment-${index}`}>{fragment.text}</span>
                                                    )
                                                )}
                                            </div>
                                        </BubbleContent>
                                    </Bubble>
                                </div>
                            </motion.div>
                        );
                    })}
                </AnimatePresence>
            </div>
        </main>
    );
}
