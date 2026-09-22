// src/app/(overlay)/wa-chat/page.tsx

"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef } from "react";

import { Bubble, BubbleContent } from "@/components/ui/bubble";

import useApplicationStatus from "@/hooks/useApplicationStatus";
import useWaChat from "@/hooks/useWaChat";
import useWaChatSettings from "@/hooks/useWaChatSettings";

import useEvent from "@/core/events/useEvent";

import type { WaChatOverlaySettings } from "@/shared/models/WaChatOverlaySettings";
import { MessageType } from "@/shared/socket/MessageType";

import useFont from "@/hooks/useFont";

import { getColorSimilarity, invertColor } from "@/utils/colors";

const EXIT_THRESHOLD = 10;

function getAuthorColor(authorColor: string, backgroundColor: string) {
    const similarity = getColorSimilarity(authorColor, backgroundColor);

    // 85% o más de similitud → invertir.
    if (similarity >= 0.85) {
        return invertColor(authorColor);
    }

    return authorColor;
}

export default function WaChatOverlay() {
    const { messages, remove } = useWaChat();

    console.log(
        "[WaChatOverlay] Mensajes WA-Chat:",
        messages.map(message => message.fragments)
    );

    const { settings, updateFromServer } = useWaChatSettings();
    const { status } = useApplicationStatus();

    useEvent<WaChatOverlaySettings>(MessageType.WaChatSettingsUpdated, updatedSettings => {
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

    const messagesRef = useRef(messages);

    useEffect(() => {
        messagesRef.current = messages;
    }, [messages]);

    const setMessageRef = useCallback((id: string, element: HTMLDivElement | null) => {
        if (element) {
            messageRefs.current.set(id, element);
        } else {
            messageRefs.current.delete(id);
        }
    }, []);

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

                for (const message of messagesRef.current) {
                    const element = messageRefs.current.get(message.id);

                    if (!element) {
                        continue;
                    }

                    const rect = element.getBoundingClientRect();

                    if (rect.top <= topLimit + EXIT_THRESHOLD) {
                        remove(message.id);
                    }
                }
            }

            animationFrame = requestAnimationFrame(checkPositions);
        };

        animationFrame = requestAnimationFrame(checkPositions);

        return () => {
            running = false;

            cancelAnimationFrame(animationFrame);
        };
    }, [remove]);

    const visibleMessages = messages.filter(message => {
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
        <main className="overlay-root wa-chat">
            {moderationWidgets.map(widget => (
                <iframe
                    key={widget.platform}
                    src={widget.url}
                    title={`StreamElements moderation widget - ${widget.platform}`}
                    aria-hidden="true"
                    tabIndex={-1}
                    className="wa-chat-moderation-widget"
                />
            ))}

            <div
                ref={containerRef}
                className="wa-chat-messages"
            >
                <AnimatePresence initial={false}>
                    {visibleMessages.map(message => {
                        const bubbleBackgroundColor = message.isBroadcaster
                            ? settings.broadcasterBubbleColor
                            : settings.bubbleColor;

                        const authorColor = getAuthorColor(message.user.color || "#000000", bubbleBackgroundColor);

                        console.log("[WaChatOverlay] Mensaje renderizado:", message.fragments);

                        return (
                            <motion.div
                                key={message.id}
                                ref={element => {
                                    setMessageRef(message.id, element);
                                }}
                                className="wa-chat-message"
                                style={{
                                    justifyContent: message.isBroadcaster ? "flex-end" : "flex-start"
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
                                <Bubble
                                    variant="secondary"
                                    align={message.isBroadcaster ? "end" : "start"}
                                    className="wa-chat-bubble"
                                    style={{
                                        opacity: settings.bubbleOpacity
                                    }}
                                >
                                    <BubbleContent
                                        className={
                                            message.isBroadcaster
                                                ? "wa-chat-bubble-content-broadcaster"
                                                : "wa-chat-bubble-content"
                                        }
                                        style={{
                                            backgroundColor: bubbleBackgroundColor
                                        }}
                                    >
                                        <div className="wa-chat-author">
                                            {message.badges?.map(badge =>
                                                badge.imageUrl ? (
                                                    <img
                                                        key={badge.id}
                                                        src={badge.imageUrl}
                                                        alt=""
                                                        className="wa-chat-badge"
                                                        style={{
                                                            height: message.isBroadcaster
                                                                ? `${settings.broadcasterBadgeHeight}px`
                                                                : `${settings.badgeHeight}px`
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

                                        <div
                                            className="wa-chat-message-content"
                                            style={{
                                                fontSize: `${settings.messageStyle.fontSize}px`,
                                                lineHeight: `${settings.messageStyle.fontSize + 4}px`,
                                                fontFamily: settings.messageStyle.fontFamily,
                                                fontWeight: settings.messageStyle.fontWeight,
                                                color: settings.messageStyle.fontColor,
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
                                                        className="wa-chat-emote"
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
                            </motion.div>
                        );
                    })}
                </AnimatePresence>
            </div>
        </main>
    );
}
