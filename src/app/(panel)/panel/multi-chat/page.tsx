// src/app/(panel)/panel/multi-chat/page.tsx

"use client";

import { AlertTriangle, ArrowDown, Ban, Broom, Clock, MessageSquareText, Pause, Trash2, Wrench, WrenchOff } from "lucide-react";

import { AnimatePresence, motion } from "framer-motion";

import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";
import { siKick, siTwitch, siYoutube } from "simple-icons";

import AutosaveStatus from "@/components/Autosave/AutosaveStatus";
import WidgetModerationModal from "@/components/StreamElements/WidgetModerationModal";

import useApplicationStatus from "@/hooks/useApplicationStatus";
import useAutosaveStatus from "@/hooks/useAutosaveStatus";
import useMultiChatSettings from "@/hooks/useMultiChatSettings";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { MessageType } from "@/shared/socket/MessageType";

import Loading from "@/components/Panel/Loading";

import useMultiChat from "@/hooks/useMultiChat";

import { getColorSimilarity, invertColor } from "@/utils/colors";

import useSocket from "@/core/socket/useSocket";
import type { ChatMessage } from "@/shared/models/ChatMessage";
import { Platform } from "@/shared/platform/Platform";

type PausedReason = "scroll" | "temporary_cursor" | "cursor" | null;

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
                    className="multi-chat-panel__platform-badge"
                    style={{ backgroundColor: `#${siTwitch.hex}` }}
                >
                    <SimpleIconComponent
                        icon={siTwitch}
                        color="#ffffff"
                        size={15}
                    />
                </div>
            );

        case Platform.Kick:
            return (
                <div
                    className="multi-chat-panel__platform-badge"
                    style={{ backgroundColor: "#000000" }}
                >
                    <SimpleIconComponent
                        icon={siKick}
                        color={`#${siKick.hex}`}
                        size={15}
                    />
                </div>
            );

        case Platform.YouTube:
            return (
                <div
                    className="multi-chat-panel__platform-badge"
                    style={{ backgroundColor: `#${siYoutube.hex}` }}
                >
                    <SimpleIconComponent
                        icon={siYoutube}
                        color="#ffffff"
                        size={15}
                    />
                </div>
            );

        default:
            return null;
    }
};

export default function MultiChatPanel() {
    const { send } = useSocket();

    const { status } = useApplicationStatus();

    const [widgetModalOpen, setWidgetModalOpen] = useState(false);

    const { settings, setSettings, loading, saving } = useMultiChatSettings({
        onSaved: savedSettings => {
            send({
                type: MessageType.MultiChatSettingsUpdated,
                data: savedSettings
            });
        }
    });

    const { messages, remove, clear } = useMultiChat();

    const chatRef = useRef<HTMLDivElement>(null);
    const isProgrammaticScrollRef = useRef(false);

    const autosaveStatus = useAutosaveStatus(saving);

    const [showConfigurationPanel, setShowConfigurationPanel] = useState(false);

    const [chatPaused, setChatPaused] = useState(false);
    const [hasNewMessages, setHasNewMessages] = useState(false);
    const [newMessagesCount, setNewMessagesCount] = useState(0);
    const [pausedReason, setPausedReason] = useState<PausedReason>(null);

    const [cursorCountdown, setCursorCountdown] = useState(0);
    const [cursorAnimationKey, setCursorAnimationKey] = useState(0);

    const cursorPauseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const cursorCountdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const hoveredMessageRef = useRef<string | null>(null);
    const pendingMouseLeaveRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const previousMessageCountRef = useRef(messages.length);
    const wasAtBottomBeforeConfigurationRef = useRef(false);

    const isAtBottom = () => {
        const chat = chatRef.current;

        if (!chat) {
            return true;
        }

        const threshold = 4;

        return chat.scrollHeight - chat.scrollTop - chat.clientHeight <= threshold;
    };

    useLayoutEffect(() => {
        if (!wasAtBottomBeforeConfigurationRef.current) {
            return;
        }

        const chat = chatRef.current;

        if (!chat) {
            return;
        }

        chat.scrollTop = chat.scrollHeight;

        wasAtBottomBeforeConfigurationRef.current = false;
    }, [showConfigurationPanel]);

    const clearCursorPause = () => {
        if (cursorPauseTimeoutRef.current) {
            clearTimeout(cursorPauseTimeoutRef.current);
            cursorPauseTimeoutRef.current = null;
        }

        if (cursorCountdownIntervalRef.current) {
            clearInterval(cursorCountdownIntervalRef.current);
            cursorCountdownIntervalRef.current = null;
        }

        setCursorCountdown(0);
    };

    const handleMessageMouseEnter = (messageId: string) => {
        if (pausedReason === "cursor" || pausedReason === "scroll") return;

        hoveredMessageRef.current = messageId;

        clearCursorPause();

        // Nueva animación del círculo
        setCursorAnimationKey(current => current + 1);

        // Pausar inmediatamente por hover
        setChatPaused(true);
        setPausedReason("temporary_cursor");
        setCursorCountdown(5);

        const startTime = Date.now();

        cursorCountdownIntervalRef.current = setInterval(() => {
            const elapsed = Date.now() - startTime;
            const remaining = Math.max(0, 5000 - elapsed);

            setCursorCountdown(Math.ceil(remaining / 1000));

            if (remaining <= 0) {
                if (cursorCountdownIntervalRef.current) {
                    clearInterval(cursorCountdownIntervalRef.current);
                    cursorCountdownIntervalRef.current = null;
                }

                setCursorCountdown(0);
                setPausedReason("cursor");
            }
        }, 100);

        cursorPauseTimeoutRef.current = setTimeout(() => {
            setPausedReason("cursor");
            setCursorCountdown(0);
        }, 5000);
    };

    const handleMessageMouseLeave = (messageId: string) => {
        // No cancelamos inmediatamente.
        // Primero damos oportunidad al siguiente mouseenter
        // de cancelar este leave.
        if (pendingMouseLeaveRef.current) {
            clearTimeout(pendingMouseLeaveRef.current);
        }

        pendingMouseLeaveRef.current = setTimeout(() => {
            pendingMouseLeaveRef.current = null;

            // Si ya estamos sobre otro mensaje, este leave
            // pertenecía al mensaje anterior y no debe hacer nada.
            if (hoveredMessageRef.current !== messageId) {
                return;
            }

            hoveredMessageRef.current = null;

            if (pausedReason === "temporary_cursor") {
                clearCursorPause();

                setChatPaused(false);
                setPausedReason(null);

                requestAnimationFrame(() => {
                    scrollToBottom(true);
                });

                return;
            }

            if (pausedReason === "cursor") {
                clearCursorPause();

                setChatPaused(true);
                setPausedReason("cursor");
            }
        }, 0);
    };

    const scrollToBottom = (smooth = true) => {
        const chat = chatRef.current;

        if (!chat) {
            return;
        }

        isProgrammaticScrollRef.current = true;

        chat.scrollTo({
            top: chat.scrollHeight,
            behavior: smooth ? "smooth" : "auto"
        });

        if (!smooth) {
            isProgrammaticScrollRef.current = false;

            setChatPaused(false);
            setHasNewMessages(false);
            setNewMessagesCount(0);
            setPausedReason(null);

            return;
        }

        const startTime = performance.now();

        const waitForBottom = () => {
            const currentChat = chatRef.current;

            if (!currentChat) {
                isProgrammaticScrollRef.current = false;
                return;
            }

            const atBottom = currentChat.scrollHeight - currentChat.scrollTop - currentChat.clientHeight <= 4;

            const elapsed = performance.now() - startTime;

            if (atBottom || elapsed >= 1000) {
                isProgrammaticScrollRef.current = false;

                setChatPaused(false);
                setHasNewMessages(false);
                setNewMessagesCount(0);
                setPausedReason(null);

                return;
            }

            requestAnimationFrame(waitForBottom);
        };

        requestAnimationFrame(waitForBottom);
    };

    useEffect(() => {
        if (pausedReason !== null) {
            return;
        }

        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                scrollToBottom(false);
            });
        });
    }, [showConfigurationPanel]);

    const handleChatScroll = () => {
        if (isProgrammaticScrollRef.current) {
            return;
        }

        if (isAtBottom()) {
            setChatPaused(false);
            setHasNewMessages(false);
            setNewMessagesCount(0);
            setPausedReason(null);
        } else {
            setChatPaused(true);
            setPausedReason("scroll");
        }
    };

    useEffect(() => {
        const chat = chatRef.current;

        if (!chat) {
            return;
        }

        const previousCount = previousMessageCountRef.current;
        const currentCount = messages.length;

        if (!chatPaused) {
            chat.scrollTop = chat.scrollHeight;

            setNewMessagesCount(0);
            setHasNewMessages(false);
        } else if (currentCount > previousCount) {
            const newCount = currentCount - previousCount;

            setNewMessagesCount(current => current + newCount);
            setHasNewMessages(true);
        }

        previousMessageCountRef.current = currentCount;
    }, [messages, chatPaused]);

    function handleBanMessage(message: ChatMessage) {}

    function handleTimeoutMessage(message: ChatMessage) {}

    function handleWarnMessage(message: ChatMessage) {}

    function handleRemoveMessage(message: ChatMessage) {
        remove(message.id);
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

    const openChatLink = async (url: string) => {
        try {
            const response = await fetch("/api/open-url", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    url
                })
            });

            if (!response.ok) {
                console.error("[MultiChat] No se pudo abrir el enlace");
            }
        } catch (error) {
            console.error("[MultiChat] Error abriendo enlace:", error);
        }
    };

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

                    <button
                        type="button"
                        className={`multi-chat-panel__visibility ${
                            showConfigurationPanel
                                ? "multi-chat-panel__visibility--visible"
                                : "multi-chat-panel__visibility--hidden"
                        }`}
                        title={showConfigurationPanel ? "Ocultar configuración" : "Mostrar configuración"}
                        onClick={() => {
                            wasAtBottomBeforeConfigurationRef.current = isAtBottom();

                            setShowConfigurationPanel(current => !current);
                        }}
                    >
                        {showConfigurationPanel ? <Wrench size={15} /> : <WrenchOff size={15} />}

                        {"Configuración"}
                    </button>
                </div>
            </header>

            {showConfigurationPanel && (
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

                    <div className="multi-chat-panel__clear">
                        <button
                            type="button"
                            onClick={() => clear()}
                        >
                            <Broom size={15} />
                            Limpiar chat
                            <span>Esto no elimina los mensajes del stream, solo del overlay</span>
                        </button>
                    </div>
                </div>
            )}

            <div className="multi-chat-panel__chat-wrapper">
                <div
                    ref={chatRef}
                    className="multi-chat-panel__chat"
                    onScroll={handleChatScroll}
                >
                    <AnimatePresence initial={false}>
                        {messages.map(message => (
                            <motion.div
                                key={message.id}
                                layout="position"
                                initial={{
                                    opacity: 0,
                                    y: 8
                                }}
                                animate={{
                                    opacity: 1,
                                    y: 0
                                }}
                                exit={{
                                    opacity: 0,
                                    y: -8
                                }}
                                transition={{
                                    opacity: {
                                        duration: 0.15
                                    },
                                    y: {
                                        duration: 0.2,
                                        ease: "easeOut"
                                    },
                                    layout: {
                                        duration: 0.22,
                                        ease: "easeOut"
                                    }
                                }}
                                className="multi-chat-panel__message"
                                onMouseEnter={() => handleMessageMouseEnter(message.id)}
                                onMouseLeave={() => handleMessageMouseLeave(message.id)}
                            >
                                <div className="multi-chat-panel__message-content">
                                    <div className="multi-chat-panel__author">
                                        <div className="multi-chat-panel__message-moderation">
                                            {!message.isBroadcaster && (
                                                <>
                                                    <button
                                                        className="multi-chat-panel__message-moderation-button"
                                                        type="button"
                                                        onClick={() => handleBanMessage(message)}
                                                    >
                                                        <Ban size={15} />
                                                    </button>
                                                    <button
                                                        className="multi-chat-panel__message-moderation-button"
                                                        type="button"
                                                        onClick={() => handleTimeoutMessage(message)}
                                                    >
                                                        <Clock size={15} />
                                                    </button>
                                                    <button
                                                        className="multi-chat-panel__message-moderation-button"
                                                        type="button"
                                                        onClick={() => handleWarnMessage(message)}
                                                    >
                                                        <AlertTriangle size={15} />
                                                    </button>
                                                </>
                                            )}
                                            <button
                                                className="multi-chat-panel__message-moderation-button"
                                                type="button"
                                                onClick={() => handleRemoveMessage(message)}
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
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
                                                color: getAuthorColor(message.user.color ?? "#000000", "#0f141c")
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

                                            if (fragment.type === "link") {
                                                return (
                                                    <button
                                                        key={`${fragment.id}-${index}`}
                                                        type="button"
                                                        className="multi-chat-panel__fragment multi-chat-panel__fragment--link"
                                                        onClick={() => void openChatLink(fragment.text)}
                                                    >
                                                        {fragment.text}
                                                    </button>
                                                );
                                            }

                                            return null;
                                        })}
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>
            </div>

            {chatPaused && (
                <button
                    type="button"
                    className="multi-chat-panel__scroll-paused"
                    onClick={() => {
                        scrollToBottom(true);
                    }}
                >
                    <span className="multi-chat-panel__scroll-paused-status">
                        {pausedReason === "scroll" && (
                            <>
                                <Pause
                                    size={12}
                                    fill="#a5b0c2"
                                />

                                <span className="multi-chat-panel__scroll-paused-label">Chat pausado por el desplazamiento</span>
                            </>
                        )}

                        {pausedReason === "temporary_cursor" && (
                            <>
                                <span className="multi-chat-panel__cursor-count">
                                    <svg
                                        key={cursorAnimationKey}
                                        className="multi-chat-panel__cursor-count-ring"
                                        viewBox="0 0 20 20"
                                        aria-hidden="true"
                                    >
                                        <circle
                                            className="multi-chat-panel__cursor-count-ring-bg"
                                            cx="10"
                                            cy="10"
                                            r="8"
                                        />
                                        <circle
                                            className="multi-chat-panel__cursor-count-ring-progress"
                                            cx="10"
                                            cy="10"
                                            r="8"
                                        />
                                    </svg>

                                    <span className="multi-chat-panel__cursor-count-value">{cursorCountdown}</span>
                                </span>

                                <span className="multi-chat-panel__scroll-paused-label">
                                    Chat pausado por el cursor del ratón
                                </span>
                            </>
                        )}

                        {pausedReason === "cursor" && (
                            <>
                                <Pause
                                    size={12}
                                    fill="#a5b0c2"
                                />

                                <span className="multi-chat-panel__scroll-paused-label">
                                    Chat pausado por el cursor del ratón
                                </span>
                            </>
                        )}

                        {hasNewMessages && (
                            <span className="multi-chat-panel__scroll-paused-count">{newMessagesCount} mensajes nuevos</span>
                        )}
                    </span>

                    <span className="multi-chat-panel__scroll-paused-hover">
                        <ArrowDown size={12} />
                        <span>Desplazarse al final del chat</span>
                    </span>
                </button>
            )}

            <WidgetModerationModal
                open={widgetModalOpen}
                onClose={() => setWidgetModalOpen(false)}
                status={status}
            />
        </main>
    );
}
