// src/app/(panel)/panel/multi-chat/page.tsx

"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, Check, MessageSquareText, Pause, Pin, PinOff, Wrench, WrenchOff, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import ChatConnectionSection from "@/components/Chat/ChatConnectionSection";
import ChatPlatformsSection from "@/components/Chat/ChatPlatformsSection";
import ClearChatButton from "@/components/Chat/ClearChatButton";
import { PinModal, ReasonModal, TimeoutModal } from "@/components/MultiChat/ModerationModals";
import MultiChatMessage from "@/components/MultiChat/MultiChatMessage";
import PlatformBadge from "@/components/MultiChat/PlatformBadge";
import ReplyBar from "@/components/MultiChat/ReplyBar";
import useTooltip from "@/hooks/useTooltip";
import HeaderToggle from "@/components/Panel/HeaderToggle";
import PanelPage from "@/components/Panel/PanelPage";
import { useToast } from "@/contexts/ToastContext";

import useEvent from "@/core/events/useEvent";
import useApplicationStatus from "@/hooks/useApplicationStatus";
import useChatScrollPause from "@/hooks/useChatScrollPause";
import useMultiChat from "@/hooks/useMultiChat";
import useMultiChatSettings from "@/hooks/useMultiChatSettings";

import { moderate, type ModerationAction } from "@/services/ChatModerationService";
import { replyToMessage } from "@/services/ChatReplyService";
import { getPinnedMessage, pinMessage, type PinnedMessage, sendPinnedMessage, unpinMessage } from "@/services/ChatPinService";

import type { AutoModMessage } from "@/shared/models/AutoModMessage";
import type { ChatMessage } from "@/shared/models/ChatMessage";
import { Platform } from "@/shared/platform/Platform";
import { MessageType } from "@/shared/socket/MessageType";

type ModalAction = Exclude<ModerationAction, "deleteMessage">;

async function openChatLink(url: string) {
    try {
        const response = await fetch("/api/open-url", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url })
        });

        if (!response.ok) {
            console.error("[MultiChat] No se pudo abrir el enlace");
        }
    } catch (error) {
        console.error("[MultiChat] Error abriendo enlace:", error);
    }
}

function PausedStatus({
    reason,
    countdown,
    animationKey
}: Readonly<{ reason: string | null; countdown: number; animationKey: number }>) {
    if (reason === "temporary_cursor") {
        return (
            <>
                <span className="multi-chat-panel__cursor-count">
                    <svg
                        key={animationKey}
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

                    <span className="multi-chat-panel__cursor-count-value">{countdown}</span>
                </span>

                <span className="multi-chat-panel__scroll-paused-label">Chat pausado por el cursor del ratón</span>
            </>
        );
    }

    if (reason === "scroll" || reason === "cursor") {
        return (
            <>
                <Pause
                    size={12}
                    fill="#a5b0c2"
                />

                <span className="multi-chat-panel__scroll-paused-label">
                    {reason === "scroll" ? "Chat pausado por el desplazamiento" : "Chat pausado por el cursor del ratón"}
                </span>
            </>
        );
    }

    return null;
}

export default function MultiChatPanel() {
    const toast = useToast();
    const tooltip = useTooltip();

    const { settings, loading, saving, change } = useMultiChatSettings({ broadcast: MessageType.MultiChatSettingsUpdated });

    const { messages, remove, removeByUserId, clear } = useMultiChat();

    const [heldAutoModMessages, setHeldAutoModMessages] = useState<AutoModMessage[]>([]);
    const [resolvingAutoModId, setResolvingAutoModId] = useState<string | null>(null);

    const [showConfiguration, setShowConfiguration] = useState(false);

    const [modal, setModal] = useState<{ action: ModalAction; message: ChatMessage } | null>(null);
    const [modalLoading, setModalLoading] = useState(false);

    /*
     * Mensajes fijados (solo Twitch). `pinModal.message` = fijar un mensaje
     * del chat; sin mensaje = escribir uno nuevo que se envía y se fija.
     */
    const { status } = useApplicationStatus();
    const canPinTwitch = Boolean(status?.streamElements.twitch.widgetModeration?.connected);

    // Responder: solo en las plataformas con la cuenta de moderación conectada.
    const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
    const [replySending, setReplySending] = useState(false);

    const canReply = (platform: Platform) => Boolean(status?.streamElements[platform]?.widgetModeration?.connected);

    async function sendReply(text: string) {
        if (!replyTo || replySending) return;

        setReplySending(true);

        try {
            await replyToMessage(replyTo, text);

            setReplyTo(null);
        } catch (error) {
            console.error("[MultiChatPanel] Error respondiendo al mensaje:", error);

            toast.error({
                title: "No se pudo enviar la respuesta",
                message: error instanceof Error ? error.message : "Error al responder."
            });
        } finally {
            setReplySending(false);
        }
    }

    const [pinModal, setPinModal] = useState<{ message?: ChatMessage } | null>(null);
    const [pinLoading, setPinLoading] = useState(false);
    const [pinned, setPinned] = useState<PinnedMessage | null>(null);

    const refreshPinned = useCallback(async () => {
        try {
            setPinned(await getPinnedMessage());
        } catch (error) {
            // No es crítico (p. ej. token caducado): solo deja de mostrarse el aviso.
            console.warn("[MultiChatPanel] No se pudo obtener el mensaje fijado:", error);
        }
    }, []);

    useEffect(() => {
        if (canPinTwitch) {
            void refreshPinned();
        } else {
            setPinned(null);
        }
    }, [canPinTwitch, refreshPinned]);

    // Al caducar el mensaje fijado, se vuelve a consultar.
    useEffect(() => {
        if (!pinned?.endsAt) return;

        const remaining = new Date(pinned.endsAt).getTime() - Date.now();
        const timer = window.setTimeout(() => void refreshPinned(), Math.max(0, remaining) + 1000);

        return () => window.clearTimeout(timer);
    }, [pinned, refreshPinned]);

    async function confirmPin(durationSeconds: number | null, text?: string) {
        if (!pinModal || pinLoading) return;

        setPinLoading(true);

        try {
            if (pinModal.message) {
                await pinMessage(pinModal.message.id, durationSeconds);
            } else {
                await sendPinnedMessage(text ?? "", durationSeconds);
            }

            toast.success({ title: "Mensaje fijado", message: "El mensaje se ha fijado en el chat de Twitch.", duration: 3000 });

            setPinModal(null);

            await refreshPinned();
        } catch (error) {
            console.error("[MultiChatPanel] Error fijando el mensaje:", error);

            toast.error({
                title: "No se pudo fijar el mensaje",
                message: error instanceof Error ? error.message : "Error al fijar el mensaje."
            });
        } finally {
            setPinLoading(false);
        }
    }

    async function unpin() {
        if (!pinned) return;

        try {
            await unpinMessage(pinned.messageId);

            setPinned(null);
        } catch (error) {
            console.error("[MultiChatPanel] Error desfijando el mensaje:", error);

            toast.error({
                title: "No se pudo desfijar el mensaje",
                message: error instanceof Error ? error.message : "Error al desfijar el mensaje."
            });
        }
    }

    const scroll = useChatScrollPause(messages, heldAutoModMessages, showConfiguration);

    useEvent<AutoModMessage>(MessageType.AutoModMessageHeld, message => {
        setHeldAutoModMessages(current => (current.some(item => item.id === message.id) ? current : [...current, message]));
    });

    async function resolveAutoModMessage(message: AutoModMessage, decision: "ALLOW" | "DENY") {
        if (resolvingAutoModId) return;

        setResolvingAutoModId(message.id);

        try {
            await moderate(Platform.Twitch, { action: "automod", messageId: message.id, decision, heldMessage: message });

            setHeldAutoModMessages(current => current.filter(item => item.id !== message.id));
        } catch (error) {
            console.error("[MultiChatPanel] Error resolviendo mensaje de AutoMod:", error);
        } finally {
            setResolvingAutoModId(null);
        }
    }

    async function deleteMessage(message: ChatMessage) {
        try {
            await moderate(message.platform, { action: "deleteMessage", messageId: message.id });

            // YouTube no notifica la eliminación por el socket.
            if (message.platform === Platform.YouTube) {
                remove(message.id);
                toast.success({ title: "Mensaje eliminado", message: "El mensaje se eliminó del chat de YouTube." });
            }
        } catch (error) {
            console.error("[MultiChatPanel] Error eliminando mensaje:", error);

            toast.error({
                title: "No se pudo eliminar el mensaje",
                message: error instanceof Error ? error.message : "No se pudo eliminar el mensaje."
            });
        }
    }

    function handleModerate(action: ModerationAction, message: ChatMessage) {
        tooltip.hide();

        if (action === "deleteMessage") {
            void deleteMessage(message);
            return;
        }

        setModal({ action, message });
    }

    async function confirmModal(value: string | number) {
        if (!modal || modalLoading) return;

        const { action, message } = modal;
        const userId = message.user.id;

        setModalLoading(true);

        try {
            if (action === "timeout") {
                await moderate(message.platform, { action, userId, duration: Number(value) });
            } else if (action === "warn") {
                await moderate(message.platform, { action, userId, reason: String(value) });
            } else {
                await moderate(message.platform, { action, userId, reason: String(value) || undefined });
            }

            if (action === "warn") {
                remove(message.id);
            } else {
                removeByUserId(userId);
            }

            setModal(null);
        } catch (error) {
            console.error(`[MultiChatPanel] Error aplicando ${action}:`, error);

            toast.error({
                title: "No se pudo completar la acción",
                message: error instanceof Error ? error.message : "Error de moderación."
            });
        } finally {
            setModalLoading(false);
        }
    }

    const closeModal = () => setModal(null);

    return (
        <PanelPage
            icon={MessageSquareText}
            title="Multi-Chat"
            saving={saving}
            loading={loading}
            className="multi-chat-panel"
            fluid
            actions={
                <>
                    {canPinTwitch && (
                        <button
                            type="button"
                            className="panel-button"
                            title="Enviar un mensaje nuevo al chat de Twitch y fijarlo"
                            onClick={() => {
                                tooltip.hide();
                                setPinModal({});
                            }}
                        >
                            <Pin size={14} />
                            Fijar mensaje
                        </button>
                    )}

                    <HeaderToggle
                        active={showConfiguration}
                        activeLabel="Configuración"
                        inactiveLabel="Configuración"
                        activeIcon={Wrench}
                        inactiveIcon={WrenchOff}
                        title={showConfiguration ? "Ocultar configuración" : "Mostrar configuración"}
                        onToggle={() => {
                            scroll.rememberBottom();
                            setShowConfiguration(current => !current);
                        }}
                    />
                </>
            }
        >
            {showConfiguration && (
                <div className="panel__body panel__body--collapsible">
                    <ChatConnectionSection />

                    <ChatPlatformsSection
                        value={settings.enableChats}
                        onChange={value => change("enableChats", value)}
                    />

                    <ClearChatButton onClear={clear} />
                </div>
            )}

            {pinned && (
                <div
                    className="multi-chat-panel__pinned"
                    role="status"
                >
                    <Pin size={15} />

                    <div className="multi-chat-panel__pinned-content">
                        <span>
                            <strong>{pinned.senderName}:</strong> {pinned.text}
                        </span>

                        <small>
                            Fijado en Twitch ·{" "}
                            {pinned.endsAt
                                ? `hasta las ${new Date(pinned.endsAt).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`
                                : "hasta el final del directo"}
                        </small>
                    </div>

                    <button
                        type="button"
                        onClick={() => void unpin()}
                    >
                        <PinOff size={13} />
                        Desfijar
                    </button>
                </div>
            )}

            <div className="multi-chat-panel__chat-wrapper">
                <div
                    ref={scroll.chatRef}
                    className="multi-chat-panel__chat"
                    onScroll={scroll.handleChatScroll}
                >
                    {messages.length === 0 && heldAutoModMessages.length === 0 && (
                        <div className="multi-chat-panel__empty">
                            <MessageSquareText size={28} />
                            <strong>Esperando mensajes</strong>
                            <span>Los mensajes de las plataformas activas aparecerán aquí.</span>
                        </div>
                    )}

                    <AnimatePresence initial={false}>
                        {messages.map(message => (
                            <MultiChatMessage
                                key={message.id}
                                message={message}
                                tooltip={tooltip.anchor}
                                onModerate={handleModerate}
                                onReply={
                                    canReply(message.platform)
                                        ? replyMessage => {
                                              tooltip.hide();
                                              setReplyTo(replyMessage);
                                          }
                                        : undefined
                                }
                                onPin={
                                    canPinTwitch
                                        ? pinnableMessage => {
                                              tooltip.hide();
                                              setPinModal({ message: pinnableMessage });
                                          }
                                        : undefined
                                }
                                onOpenLink={url => void openChatLink(url)}
                                onMouseEnter={() => scroll.handleMessageMouseEnter(message.id)}
                                onMouseLeave={() => scroll.handleMessageMouseLeave(message.id)}
                            />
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
                                        <button
                                            type="button"
                                            onClick={() => void resolveAutoModMessage(message, "ALLOW")}
                                            disabled={resolvingAutoModId !== null}
                                        >
                                            <Check size={14} /> Aprobar
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => void resolveAutoModMessage(message, "DENY")}
                                            disabled={resolvingAutoModId !== null}
                                        >
                                            <X size={14} /> Denegar
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>
            </div>

            {scroll.chatPaused && (
                <button
                    type="button"
                    className="multi-chat-panel__scroll-paused"
                    onClick={() => scroll.scrollToBottom(true)}
                >
                    <span className="multi-chat-panel__scroll-paused-status">
                        <PausedStatus
                            reason={scroll.pausedReason}
                            countdown={scroll.cursorCountdown}
                            animationKey={scroll.cursorAnimationKey}
                        />

                        {scroll.hasNewMessages && (
                            <span className="multi-chat-panel__scroll-paused-count">
                                {scroll.newMessagesCount} mensajes nuevos
                            </span>
                        )}
                    </span>

                    <span className="multi-chat-panel__scroll-paused-hover">
                        <ArrowDown size={12} />
                        <span>Desplazarse al final del chat</span>
                    </span>
                </button>
            )}

            {modal && (modal.action === "ban" || modal.action === "warn") && (
                <ReasonModal
                    kind={modal.action}
                    message={modal.message}
                    loading={modalLoading}
                    onClose={closeModal}
                    onConfirm={reason => void confirmModal(reason)}
                />
            )}

            {modal?.action === "timeout" && (
                <TimeoutModal
                    message={modal.message}
                    loading={modalLoading}
                    onClose={closeModal}
                    onConfirm={seconds => void confirmModal(seconds)}
                />
            )}

            {replyTo && (
                <ReplyBar
                    message={replyTo}
                    sending={replySending}
                    onSend={text => void sendReply(text)}
                    onCancel={() => setReplyTo(null)}
                />
            )}

            {pinModal && (
                <PinModal
                    message={pinModal.message}
                    loading={pinLoading}
                    onClose={() => setPinModal(null)}
                    onConfirm={(durationSeconds, text) => void confirmPin(durationSeconds, text)}
                />
            )}

            {tooltip.portal}
        </PanelPage>
    );
}
