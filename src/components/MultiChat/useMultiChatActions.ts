// src/components/MultiChat/useMultiChatActions.ts

import { useCallback, useEffect, useState } from "react";

import useEvent from "@/core/events/useEvent";
import { useToast } from "@wavyn/core/toast/ToastContext";

import { ApiError } from "@wavyn/core/lib/api";

import { moderate } from "@/services/ChatModerationService";
import { type ModerationAction } from "@wavyn/core/lib/chat/moderation";
import { getPinnedMessage, pinMessage, sendPinnedMessage, unpinMessage } from "@/services/ChatPinService";
import { type PinnedMessage } from "@wavyn/core/lib/chat/pin";
import { replyToMessage } from "@/services/ChatReplyService";

import type { AutoModMessage } from "@wavyn/core/shared/AutoModMessage";
import type { ChatMessage } from "@wavyn/core/shared/ChatMessage";
import { Platform } from "@wavyn/core/shared/Platform";
import { MessageType } from "@/shared/socket/MessageType";

/*
 * Acciones del panel Multi-Chat, separadas por responsabilidad.
 * Todas avisan con un toast cuando la acción falla.
 */

function errorMessage(error: unknown, fallback: string) {
    return error instanceof Error ? error.message : fallback;
}

/**
 * Mensaje fijado del chat de Twitch. `pinModal.message` = fijar un mensaje
 * del chat; sin mensaje = escribir uno nuevo que se envía y se fija.
 */
export function usePinnedMessage(canPin: boolean) {
    const toast = useToast();

    const [pinModal, setPinModal] = useState<{ message?: ChatMessage; text?: string } | null>(null);
    const [pinLoading, setPinLoading] = useState(false);
    const [pinned, setPinned] = useState<PinnedMessage | null>(null);

    const refreshPinned = useCallback(async () => {
        try {
            setPinned(await getPinnedMessage());
        } catch (error) {
            // No es crítico: solo deja de mostrarse el aviso. Con la cuenta sin conectar (401) ni se registra.
            setPinned(null);

            if (!(error instanceof ApiError && error.status === 401)) {
                console.warn("[MultiChatPanel] No se pudo obtener el mensaje fijado:", error);
            }
        }
    }, []);

    useEffect(() => {
        if (canPin) {
            void refreshPinned();
        } else {
            setPinned(null);
        }
    }, [canPin, refreshPinned]);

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

            toast.error({ title: "No se pudo fijar el mensaje", message: errorMessage(error, "Error al fijar el mensaje.") });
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

            toast.error({ title: "No se pudo desfijar el mensaje", message: errorMessage(error, "Error al desfijar el mensaje.") });
        }
    }

    return { pinned, pinModal, setPinModal, pinLoading, confirmPin, unpin };
}

/**
 * Responder a un mensaje del chat.
 */
export function useChatReply() {
    const toast = useToast();

    const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
    const [replySending, setReplySending] = useState(false);

    async function sendReply(text: string) {
        if (!replyTo || replySending) return;

        setReplySending(true);

        try {
            await replyToMessage(replyTo, text);

            setReplyTo(null);
        } catch (error) {
            console.error("[MultiChatPanel] Error respondiendo al mensaje:", error);

            toast.error({ title: "No se pudo enviar la respuesta", message: errorMessage(error, "Error al responder.") });
        } finally {
            setReplySending(false);
        }
    }

    return { replyTo, setReplyTo, replySending, sendReply };
}

/**
 * Mensajes de Twitch retenidos por AutoMod, pendientes de aprobar o rechazar.
 */
export function useAutoModQueue() {
    const toast = useToast();

    const [heldAutoModMessages, setHeldAutoModMessages] = useState<AutoModMessage[]>([]);
    const [resolvingAutoModId, setResolvingAutoModId] = useState<string | null>(null);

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

            toast.error({
                title: decision === "ALLOW" ? "No se pudo aprobar el mensaje" : "No se pudo rechazar el mensaje",
                message: errorMessage(error, "Error de AutoMod.")
            });
        } finally {
            setResolvingAutoModId(null);
        }
    }

    return { heldAutoModMessages, resolvingAutoModId, resolveAutoModMessage };
}

type ModalAction = Exclude<ModerationAction, "deleteMessage">;

interface ModerationOptions {
    remove(messageId: string): void;
    removeByUserId(userId: string): void;
    /** Se llama antes de abrir un modal o borrar (p. ej. para ocultar el tooltip). */
    onAction?(): void;
}

/**
 * Moderación de mensajes: borrar directamente o, para timeout/ban/aviso,
 * pedir los datos en un modal.
 */
/** Id de los avisos de Twitch (TwitchEventProcessor): tras el prefijo, el id real del mensaje del chat. */
const TWITCH_NOTIFICATION_PREFIX = "notification:twitch:";

export function useChatModeration({ remove, removeByUserId, onAction }: ModerationOptions) {
    const toast = useToast();

    const [modal, setModal] = useState<{ action: ModalAction; message: ChatMessage } | null>(null);
    const [modalLoading, setModalLoading] = useState(false);

    async function deleteMessage(message: ChatMessage) {
        // Avisos (canje, renovación, KICKs...): se quitan del chat de Wavyn y de los overlays. Los avisos de Twitch con
        // mensaje (renovación, anuncio) son mensajes reales del chat: también se borran en Twitch.
        if (message.system) {
            const twitchMessageId = message.id.startsWith(TWITCH_NOTIFICATION_PREFIX)
                ? message.id.slice(TWITCH_NOTIFICATION_PREFIX.length)
                : null;

            if (twitchMessageId) {
                await moderate(message.platform, { action: "deleteMessage", messageId: twitchMessageId }).catch(error =>
                    console.warn("[MultiChatPanel] No se pudo borrar el aviso en Twitch:", error)
                );
            }

            remove(message.id);
            return;
        }

        try {
            await moderate(message.platform, { action: "deleteMessage", messageId: message.id });

            // YouTube no notifica la eliminación por el socket.
            if (message.platform === Platform.YouTube) {
                remove(message.id);
                toast.success({ title: "Mensaje eliminado", message: "El mensaje se eliminó del chat de YouTube." });
            }
        } catch (error) {
            console.error("[MultiChatPanel] Error eliminando mensaje:", error);

            toast.error({ title: "No se pudo eliminar el mensaje", message: errorMessage(error, "No se pudo eliminar el mensaje.") });
        }
    }

    function handleModerate(action: ModerationAction, message: ChatMessage) {
        onAction?.();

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

            // Advertir no borra nada en la plataforma: el mensaje se queda y se confirma con un aviso.
            if (action === "warn") {
                toast.success({
                    title: "Advertencia enviada",
                    message: `${message.user.displayName} ha recibido la advertencia.`
                });
            } else {
                removeByUserId(userId);
            }

            setModal(null);
        } catch (error) {
            console.error(`[MultiChatPanel] Error aplicando ${action}:`, error);

            toast.error({ title: "No se pudo completar la acción", message: errorMessage(error, "Error de moderación.") });
        } finally {
            setModalLoading(false);
        }
    }

    const closeModal = () => setModal(null);

    return { modal, modalLoading, handleModerate, confirmModal, closeModal };
}
