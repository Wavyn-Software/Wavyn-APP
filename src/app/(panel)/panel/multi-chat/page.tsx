// src/app/(panel)/panel/multi-chat/page.tsx

"use client";

import {
    AlertTriangle,
    ArrowDown,
    Ban,
    Broom,
    Clock,
    Check,
    MessageSquareText,
    Pause,
    Trash2,
    Wrench,
    WrenchOff,
    X
} from "lucide-react";

import { createPortal } from "react-dom";

import { AnimatePresence, motion } from "framer-motion";

import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";
import { siKick, siTwitch, siYoutube } from "simple-icons";

import AutosaveStatus from "@/components/Autosave/AutosaveStatus";
import WidgetModerationModal from "@/components/StreamElements/WidgetModerationModal";
import { useToast } from "@/contexts/ToastContext";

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
import type { AutoModMessage } from "@/shared/models/AutoModMessage";
import { Platform } from "@/shared/platform/Platform";
import useEvent from "@/core/events/useEvent";

type PausedReason = "scroll" | "temporary_cursor" | "cursor" | null;

const TIMEOUT_OPTIONS = [
    { label: "1s", seconds: 1 },
    { label: "30s", seconds: 30 },
    { label: "1m", seconds: 60 },
    { label: "10m", seconds: 600 },
    { label: "30m", seconds: 1800 },
    { label: "1h", seconds: 3600 },
    { label: "4h", seconds: 14400 },
    { label: "12h", seconds: 43200 },
    { label: "1d", seconds: 86400 },
    { label: "7d", seconds: 604800 },
    { label: "14d", seconds: 1209600 }
];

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

const handleTooltipPosition = (event: React.MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget;
    const tooltip = button.querySelector<HTMLElement>(".multi-chat-panel__tooltip");

    if (!tooltip) return;

    tooltip.style.left = "50%";
    tooltip.style.transform = "translateX(-50%)";

    requestAnimationFrame(() => {
        const rect = tooltip.getBoundingClientRect();
        const margin = 8;

        let offset = 0;

        if (rect.left < margin) {
            offset = margin - rect.left;
        } else if (rect.right > window.innerWidth - margin) {
            offset = window.innerWidth - margin - rect.right;
        }

        tooltip.style.transform = `translateX(calc(-50% + ${offset}px))`;
    });
};

const BanModalConfirm = ({
    banModalMessage,
    setBanModalMessage,
    banLoading,
    banReason,
    setBanReason,
    confirmBanMessage
}: {
    banModalMessage: ChatMessage;
    setBanModalMessage: (message: ChatMessage | null) => void;
    banLoading: boolean;
    banReason: string;
    setBanReason: (reason: string) => void;
    confirmBanMessage: () => Promise<void>;
}) => {
    if (banModalMessage.platform === Platform.Twitch)
        return (
            <div
                className="ban-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="ban-modal-title"
                onMouseDown={event => {
                    if (event.target === event.currentTarget && !banLoading) {
                        setBanModalMessage(null);
                    }
                }}
            >
                <div className="ban-modal__content">
                    <header className="ban-modal__header">
                        <div>
                            <span>Moderación de Twitch</span>
                            <h2 id="ban-modal-title">Banear usuario</h2>
                        </div>

                        <button
                            type="button"
                            aria-label="Cerrar"
                            onClick={() => setBanModalMessage(null)}
                            disabled={banLoading}
                        >
                            <X size={18} />
                        </button>
                    </header>

                    <div className="ban-modal__body">
                        <p>
                            Vas a banear permanentemente a <strong>{banModalMessage.user.displayName}</strong>.
                        </p>

                        <label htmlFor="ban-reason">Razón del baneo</label>

                        <textarea
                            id="ban-reason"
                            value={banReason}
                            onChange={event => setBanReason(event.target.value)}
                            placeholder="Explica por qué se banea al usuario..."
                            maxLength={500}
                            rows={4}
                            disabled={banLoading}
                            autoFocus
                        />

                        <span className="ban-modal__hint">El usuario permanecerá baneado hasta que sea desbaneado.</span>
                    </div>

                    <footer className="ban-modal__footer">
                        <button
                            type="button"
                            onClick={() => setBanModalMessage(null)}
                            disabled={banLoading}
                        >
                            Cancelar
                        </button>

                        <button
                            type="button"
                            className="ban-modal__confirm"
                            onClick={confirmBanMessage}
                            disabled={banLoading}
                        >
                            {banLoading ? "Baneando..." : "Confirmar baneo"}
                        </button>
                    </footer>
                </div>
            </div>
        );

    return null;
};

const TimeoutModalConfirm = ({
    timeoutModalMessage,
    setTimeoutModalMessage,
    timeoutLoading,
    applyTimeout
}: {
    timeoutModalMessage: ChatMessage;
    setTimeoutModalMessage: (message: ChatMessage | null) => void;
    timeoutLoading: boolean;
    applyTimeout: (duration: number) => Promise<void>;
}) => (
    <div
        className="timeout-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="timeout-modal-title"
        onMouseDown={event => {
            if (event.target === event.currentTarget && !timeoutLoading) {
                setTimeoutModalMessage(null);
            }
        }}
    >
        <div className="timeout-modal__content timeout-modal__content">
            <header className="timeout-modal__header">
                <div>
                    <span>Moderación de Twitch</span>
                    <h2 id="timeout-modal-title">Timeout</h2>
                </div>

                <button
                    type="button"
                    aria-label="Cerrar"
                    onClick={() => setTimeoutModalMessage(null)}
                    disabled={timeoutLoading}
                >
                    <X size={18} />
                </button>
            </header>

            <div className="timeout-modal__body">
                <div
                    className={`timeout-modal__options ${timeoutLoading ? "timeout-modal__options--loading" : ""}`}
                    aria-hidden={timeoutLoading}
                >
                    {TIMEOUT_OPTIONS.map(option => (
                        <button
                            key={option.seconds}
                            type="button"
                            className="timeout-modal__option"
                            disabled={timeoutLoading}
                            onClick={() => {
                                void applyTimeout(option.seconds);
                            }}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>

                {timeoutLoading && (
                    <div
                        className="timeout-modal__loading-overlay"
                        role="status"
                        aria-live="polite"
                        aria-label="Aplicando timeout"
                    >
                        <span className="timeout-modal__spinner" />
                    </div>
                )}
            </div>

            <footer className="timeout-modal__footer">
                <button
                    type="button"
                    onClick={() => setTimeoutModalMessage(null)}
                    disabled={timeoutLoading}
                >
                    Cancelar
                </button>
            </footer>
        </div>
    </div>
);

const WarnModalConfirm = ({
    warnModalMessage,
    setWarnModalMessage,
    warnLoading,
    warnReason,
    setWarnReason,
    confirmWarnMessage
}: {
    warnModalMessage: ChatMessage;
    setWarnModalMessage: (message: ChatMessage | null) => void;
    warnLoading: boolean;
    warnReason: string;
    setWarnReason: (reason: string) => void;
    confirmWarnMessage: () => Promise<void>;
}) => {
    if (warnModalMessage.platform === Platform.Twitch)
        return (
            <div
                className="warn-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="warn-modal-title"
                onMouseDown={event => {
                    if (event.target === event.currentTarget && !warnLoading) {
                        setWarnModalMessage(null);
                    }
                }}
            >
                <div className="warn-modal__content">
                    <header className="warn-modal__header">
                        <div>
                            <span>Moderación de Twitch</span>
                            <h2 id="warn-modal-title">Advertir usuario</h2>
                        </div>

                        <button
                            type="button"
                            aria-label="Cerrar"
                            onClick={() => setWarnModalMessage(null)}
                            disabled={warnLoading}
                        >
                            <X size={18} />
                        </button>
                    </header>

                    <div className="warn-modal__body">
                        <p>
                            Vas a advertir a <strong>{warnModalMessage.user.displayName}</strong>.
                        </p>

                        <label htmlFor="warn-reason">Razón de la advertencia</label>

                        <textarea
                            id="warn-reason"
                            value={warnReason}
                            onChange={event => setWarnReason(event.target.value)}
                            placeholder="Explica por qué se advierte al usuario..."
                            maxLength={500}
                            rows={4}
                            disabled={warnLoading}
                            autoFocus
                        />

                        <span className="warn-modal__hint">El usuario permanecerá advertido hasta que sea desadvertido.</span>
                    </div>

                    <footer className="warn-modal__footer">
                        <button
                            type="button"
                            onClick={() => setWarnModalMessage(null)}
                            disabled={warnLoading}
                        >
                            Cancelar
                        </button>

                        <button
                            type="button"
                            className="warn-modal__confirm"
                            onClick={confirmWarnMessage}
                            disabled={warnLoading || !warnReason.trim()}
                        >
                            {warnLoading ? "Advertiendo..." : "Confirmar advertencia"}
                        </button>
                    </footer>
                </div>
            </div>
        );

    return null;
};

export default function MultiChatPanel() {
    const toast = useToast();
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

    const { messages, remove, removeByUserId, clear } = useMultiChat();
    const [heldAutoModMessages, setHeldAutoModMessages] = useState<AutoModMessage[]>([]);
    const [resolvingAutoModId, setResolvingAutoModId] = useState<string | null>(null);

    useEvent<AutoModMessage>(MessageType.AutoModMessageHeld, message => {
        setHeldAutoModMessages(current => current.some(item => item.id === message.id) ? current : [...current, message]);
    });

    async function resolveAutoModMessage(message: AutoModMessage, decision: "ALLOW" | "DENY") {
        if (resolvingAutoModId) return;
        setResolvingAutoModId(message.id);
        try {
            const response = await fetch("/api/twitch/moderation", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "automod", messageId: message.id, decision, heldMessage: message })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error ?? "No se pudo resolver el mensaje retenido.");
            setHeldAutoModMessages(current => current.filter(item => item.id !== message.id));
        } catch (error) {
            console.error("[MultiChatPanel] Error resolviendo mensaje de AutoMod:", error);
        } finally {
            setResolvingAutoModId(null);
        }
    }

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

    const previousMessageCountRef = useRef(messages.length + heldAutoModMessages.length);
    const wasAtBottomBeforeConfigurationRef = useRef(false);

    const [banModalMessage, setBanModalMessage] = useState<ChatMessage | null>(null);
    const [banReason, setBanReason] = useState("");
    const [banLoading, setBanLoading] = useState(false);

    const [timeoutModalMessage, setTimeoutModalMessage] = useState<ChatMessage | null>(null);
    const [timeoutLoading, setTimeoutLoading] = useState(false);

    const [warnModalMessage, setWarnModalMessage] = useState<ChatMessage | null>(null);
    const [warnReason, setWarnReason] = useState("");
    const [warnLoading, setWarnLoading] = useState(false);

    const [tooltip, setTooltip] = useState<{
        text: string;
        left: number;
        top: number;
    } | null>(null);

    const tooltipRef = useRef<HTMLDivElement>(null);

    const showTooltip = (button: HTMLButtonElement, text: string) => {
        const rect = button.getBoundingClientRect();

        setTooltip({
            text,
            left: rect.left + rect.width / 2,
            top: rect.top - 8
        });
    };

    const hideTooltip = () => {
        setTooltip(null);
    };

    useLayoutEffect(() => {
        if (!tooltip || !tooltipRef.current) return;

        const rect = tooltipRef.current.getBoundingClientRect();
        const margin = 8;

        let left = tooltip.left;

        if (rect.left < margin) {
            left += margin - rect.left;
        } else if (rect.right > window.innerWidth - margin) {
            left -= rect.right - (window.innerWidth - margin);
        }

        if (left !== tooltip.left) {
            setTooltip(current => (current ? { ...current, left } : null));
        }
    }, [tooltip]);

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
        const currentCount = messages.length + heldAutoModMessages.length;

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
    }, [messages, heldAutoModMessages, chatPaused]);

    function handleBanMessage(message: ChatMessage) {
        if (message.platform === Platform.Twitch) {
            setBanReason("");
            setBanModalMessage(message);
            return;
        }
    }

    function handleTimeoutMessage(message: ChatMessage) {
        if (message.platform === Platform.Twitch) {
            setTimeoutModalMessage(message);
            return;
        }

        // Mantener aquí la lógica actual de las demás plataformas.
    }

    function handleWarnMessage(message: ChatMessage) {
        if (message.platform === Platform.Twitch) {
            setWarnReason("");
            setWarnModalMessage(message);
            return;
        }
    }

    async function handleRemoveMessage(message: ChatMessage) {
        if (message.platform === Platform.Twitch || message.platform === Platform.Kick || message.platform === Platform.YouTube) {
            await removeMessage(message);
            return;
        }
    }

    async function confirmBanMessage() {
        if (!banModalMessage || banLoading) {
            return;
        }

        const reason = banReason.trim();

        setBanLoading(true);

        if (banModalMessage.platform === Platform.Twitch) {
            try {
                const response = await fetch("/api/twitch/moderation", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        action: "ban",
                        userId: banModalMessage.user.id,
                        reason: reason ?? undefined
                    })
                });
                if (!response.ok) throw new Error("No se pudo banear al usuario en Twitch.");

                removeByUserId(banModalMessage.user.id);
                setBanModalMessage(null);
                setBanReason("");
            } catch (exception) {
                console.error("[MultiChatPanel] Error baneando usuario:", exception);
            } finally {
                setBanLoading(false);
            }
        } else if (banModalMessage.platform === Platform.Kick) {
            try {
                const response = await fetch("/api/kick/moderation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "ban", userId: banModalMessage.user.id, reason }) });
                if (!response.ok) throw new Error("No se pudo banear al usuario en Kick.");
                removeByUserId(banModalMessage.user.id); setBanModalMessage(null); setBanReason("");
            } catch (exception) { console.error("[MultiChatPanel] Error baneando usuario en Kick:", exception); }
            finally { setBanLoading(false); }
        }
    }

    async function applyTimeoutMessage(duration: number) {
        if (!timeoutModalMessage || timeoutLoading) {
            return;
        }

        setTimeoutLoading(true);

        if (timeoutModalMessage.platform === Platform.Twitch) {
            try {
                const response = await fetch("/api/twitch/moderation", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        action: "timeout",
                        userId: timeoutModalMessage.user.id,
                        duration
                    })
                });
                if (!response.ok) throw new Error("No se pudo aplicar timeout en Twitch.");

                removeByUserId(timeoutModalMessage.user.id);
                setTimeoutModalMessage(null);
            } catch (exception) {
                console.error("[MultiChatPanel] Error suspendiendo usuario:", exception);
            } finally {
                setTimeoutLoading(false);
            }
        } else if (timeoutModalMessage.platform === Platform.Kick) {
            try {
                const response = await fetch("/api/kick/moderation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "timeout", userId: timeoutModalMessage.user.id, duration }) });
                if (!response.ok) throw new Error("No se pudo aplicar timeout en Kick.");
                removeByUserId(timeoutModalMessage.user.id); setTimeoutModalMessage(null);
            } catch (exception) { console.error("[MultiChatPanel] Error suspendiendo usuario en Kick:", exception); }
            finally { setTimeoutLoading(false); }
        }
    }

    async function confirmWarnMessage() {
        if (!warnModalMessage || warnLoading) {
            return;
        }

        const reason = warnReason.trim();

        if (!reason) {
            return;
        }

        setWarnLoading(true);

        if (warnModalMessage.platform === Platform.Twitch) {
            try {
                await fetch("/api/twitch/moderation", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        action: "warn",
                        userId: warnModalMessage.user.id,
                        reason
                    })
                });

                remove(warnModalMessage.id);
                setWarnModalMessage(null);
                setWarnReason("");
            } catch (exception) {
                console.error("[MultiChatPanel] Error advirtiendo usuario:", exception);
            } finally {
                setWarnLoading(false);
            }
        }
    }

    async function removeMessage(message: ChatMessage) {
        if (!message) return;

        if (message.platform === Platform.Twitch) {
            try {
                await fetch("/api/twitch/moderation", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        action: "deleteMessage",
                        messageId: message.id
                    })
                });
            } catch (exception) {
                console.error("[MultiChatPanel] Error eliminando mensaje:", exception);
            }
        } else if (message.platform === Platform.Kick) {
            try {
                const response = await fetch("/api/kick/moderation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "deleteMessage", messageId: message.id }) });
                if (!response.ok) throw new Error("No se pudo eliminar el mensaje de Kick.");
            } catch (exception) { console.error("[MultiChatPanel] Error eliminando mensaje de Kick:", exception); }
        } else if (message.platform === Platform.YouTube) {
            try {
                const response = await fetch("/api/youtube/moderation", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "deleteMessage", messageId: message.id })
                });
                const result = (await response.json().catch(() => null)) as { error?: string } | null;
                if (!response.ok) throw new Error(result?.error ?? "No se pudo eliminar el mensaje de YouTube.");
                remove(message.id);
                toast.success({ title: "Mensaje eliminado", message: "El mensaje se eliminó del chat de YouTube." });
            } catch (exception) {
                console.error("[MultiChatPanel] Error eliminando mensaje de YouTube:", exception);
                toast.error({
                    title: "No se pudo eliminar el mensaje",
                    message: exception instanceof Error ? exception.message : "No se pudo eliminar el mensaje de YouTube."
                });
            }
        }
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
                                                        aria-label={`Banear a ${message.user.displayName}`}
                                                        onMouseEnter={event =>
                                                            showTooltip(
                                                                event.currentTarget,
                                                                `Banear a ${message.user.displayName}`
                                                            )
                                                        }
                                                        onMouseLeave={hideTooltip}
                                                        onFocus={event =>
                                                            showTooltip(
                                                                event.currentTarget,
                                                                `Banear a ${message.user.displayName}`
                                                            )
                                                        }
                                                        onBlur={hideTooltip}
                                                        onClick={() => handleBanMessage(message)}
                                                    >
                                                        <Ban size={15} />
                                                    </button>
                                                    <button
                                                        className="multi-chat-panel__message-moderation-button"
                                                        type="button"
                                                        aria-label={`Dar timeout a ${message.user.displayName}`}
                                                        onMouseEnter={event =>
                                                            showTooltip(
                                                                event.currentTarget,
                                                                `Dar timeout a ${message.user.displayName}`
                                                            )
                                                        }
                                                        onMouseLeave={hideTooltip}
                                                        onFocus={event =>
                                                            showTooltip(
                                                                event.currentTarget,
                                                                `Dar timeout a ${message.user.displayName}`
                                                            )
                                                        }
                                                        onBlur={hideTooltip}
                                                        onClick={() => handleTimeoutMessage(message)}
                                                    >
                                                        <Clock size={15} />
                                                    </button>
                                                    {message.platform === Platform.Twitch && <button
                                                        className="multi-chat-panel__message-moderation-button"
                                                        type="button"
                                                        aria-label={`Advertir a ${message.user.displayName}`}
                                                        onMouseEnter={event =>
                                                            showTooltip(
                                                                event.currentTarget,
                                                                `Advertir a ${message.user.displayName}`
                                                            )
                                                        }
                                                        onMouseLeave={hideTooltip}
                                                        onFocus={event =>
                                                            showTooltip(
                                                                event.currentTarget,
                                                                `Advertir a ${message.user.displayName}`
                                                            )
                                                        }
                                                        onBlur={hideTooltip}
                                                        onClick={() => handleWarnMessage(message)}
                                                    >
                                                        <AlertTriangle size={15} />
                                                    </button>}
                                                </>
                                            )}
                                            <button
                                                className="multi-chat-panel__message-moderation-button"
                                                type="button"
                                                aria-label={`Eliminar mensaje de ${message.user.displayName}`}
                                                onClick={() => handleRemoveMessage(message)}
                                                onMouseEnter={event =>
                                                    showTooltip(
                                                        event.currentTarget,
                                                        `Eliminar mensaje de ${message.user.displayName}`
                                                    )
                                                }
                                                onMouseLeave={hideTooltip}
                                                onFocus={event =>
                                                    showTooltip(
                                                        event.currentTarget,
                                                        `Eliminar mensaje de ${message.user.displayName}`
                                                    )
                                                }
                                                onBlur={hideTooltip}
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
                        {heldAutoModMessages.map(message => (
                            <motion.div
                                key={`automod-${message.id}`}
                                layout="position"
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                className="multi-chat-panel__message multi-chat-panel__message--automod"
                            >
                                <div className="multi-chat-panel__message-content">
                                    <div className="multi-chat-panel__author">
                                        <PlatformBadge platform={Platform.Twitch} />
                                        <strong className="multi-chat-panel__author-name">{message.user.displayName}:</strong>
                                        <span className="multi-chat-panel__automod-label">Retenido por AutoMod</span>
                                    </div>
                                    <div className="multi-chat-panel__message-text">{message.message}</div>
                                    <div className="multi-chat-panel__automod-actions">
                                        <button type="button" onClick={() => void resolveAutoModMessage(message, "ALLOW")} disabled={resolvingAutoModId !== null}>
                                            <Check size={14} /> Aprobar
                                        </button>
                                        <button type="button" onClick={() => void resolveAutoModMessage(message, "DENY")} disabled={resolvingAutoModId !== null}>
                                            <X size={14} /> Denegar
                                        </button>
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

            {banModalMessage && (
                <BanModalConfirm
                    banModalMessage={banModalMessage}
                    setBanModalMessage={setBanModalMessage}
                    banLoading={banLoading}
                    banReason={banReason}
                    setBanReason={setBanReason}
                    confirmBanMessage={confirmBanMessage}
                />
            )}

            {timeoutModalMessage && (
                <TimeoutModalConfirm
                    timeoutModalMessage={timeoutModalMessage}
                    setTimeoutModalMessage={setTimeoutModalMessage}
                    timeoutLoading={timeoutLoading}
                    applyTimeout={applyTimeoutMessage}
                />
            )}

            {warnModalMessage && (
                <WarnModalConfirm
                    warnModalMessage={warnModalMessage}
                    setWarnModalMessage={setWarnModalMessage}
                    warnLoading={warnLoading}
                    warnReason={warnReason}
                    setWarnReason={setWarnReason}
                    confirmWarnMessage={confirmWarnMessage}
                />
            )}

            <WidgetModerationModal
                open={widgetModalOpen}
                onClose={() => setWidgetModalOpen(false)}
                status={status}
            />

            {tooltip &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        ref={tooltipRef}
                        className="multi-chat-panel__tooltip-portal"
                        style={{
                            left: tooltip.left,
                            top: tooltip.top
                        }}
                    >
                        {tooltip.text}
                    </div>,
                    document.body
                )}
        </main>
    );
}
