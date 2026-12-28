// src/components/MultiChat/useMultiChatActions.ts

import { useState } from "react";

import {
    type PinActions,
    useAutoModDecision,
    useChatModeration as useCoreChatModeration,
    useChatReply as useCoreChatReply,
    usePinnedMessage as useCorePinnedMessage
} from "@wavyn/core/components/MultiChat/useMultiChatActions";
import { ApiError } from "@wavyn/core/lib/api";
import type { AutoModMessage } from "@wavyn/core/shared/AutoModMessage";
import type { ChatMessage } from "@wavyn/core/shared/ChatMessage";
import { Platform } from "@wavyn/core/shared/Platform";
import { useToast } from "@wavyn/core/toast/ToastContext";

import { t } from "@wavyn/core/i18n";
import useEvent from "@/core/events/useEvent";
import { moderate } from "@/services/ChatModerationService";
import { getPinnedMessage, pinMessage, sendPinnedMessage, unpinMessage } from "@/services/ChatPinService";
import { replyToMessage } from "@/services/ChatReplyService";
import { MessageType } from "@/shared/socket/MessageType";

/*
 * Las acciones del Multi Chat (de Wavyn-Core) con la cuenta conectada en Wavyn.
 */

const PIN_ACTIONS: PinActions = {
    async get() {
        try {
            return await getPinnedMessage();
        } catch (error) {
            // Con la cuenta sin conectar (401) no hay mensaje fijado que mostrar.
            if (error instanceof ApiError && error.status === 401) return null;
            throw error;
        }
    },
    pin: (message, durationSeconds) =>
        "messageId" in message
            ? pinMessage(message.messageId, durationSeconds)
            : sendPinnedMessage(message.text, durationSeconds),
    unpin: unpinMessage
};

/** Mensaje fijado del chat de Twitch (solo con Twitch conectado). */
export function usePinnedMessage(canPin: boolean) {
    return useCorePinnedMessage(canPin ? Platform.Twitch : null, PIN_ACTIONS);
}

/** Responder a un mensaje del chat. */
export function useChatReply() {
    return useCoreChatReply(replyToMessage);
}

/** Mensajes de Twitch retenidos por AutoMod (llegan por el socket de Wavyn), pendientes de aprobar o rechazar. */
export function useAutoModQueue() {
    const [heldAutoModMessages, setHeldAutoModMessages] = useState<AutoModMessage[]>([]);

    useEvent<AutoModMessage>(MessageType.AutoModMessageHeld, message => {
        setHeldAutoModMessages(current => (current.some(item => item.id === message.id) ? current : [...current, message]));
    });

    const { resolvingAutoModId, resolveAutoModMessage } = useAutoModDecision(
        (message, decision) =>
            moderate(Platform.Twitch, { action: "automod", messageId: message.id, decision, heldMessage: message }),
        messageId => setHeldAutoModMessages(current => current.filter(item => item.id !== messageId))
    );

    return { heldAutoModMessages, resolvingAutoModId, resolveAutoModMessage };
}

/** Id de los avisos de Twitch (TwitchEventProcessor): tras el prefijo, el id real del mensaje del chat. */
const TWITCH_NOTIFICATION_PREFIX = "notification:twitch:";

interface ModerationOptions {
    remove(messageId: string): void;
    removeByUserId(userId: string): void;
    /** Se llama antes de abrir un modal o borrar (p. ej. para ocultar el tooltip). */
    onAction?(): void;
}

/** Moderación de mensajes con la cuenta conectada de cada plataforma. */
export function useChatModeration({ remove, removeByUserId, onAction }: ModerationOptions) {
    const toast = useToast();

    return useCoreChatModeration({
        moderate,
        remove,
        removeByUserId: (_platform, userId) => removeByUserId(userId),
        onAction,
        // YouTube no avisa por el socket de los mensajes borrados.
        onDeleted: (message: ChatMessage) => {
            if (message.platform === Platform.YouTube) {
                toast.success({
                    title: t("app.multiChatActions.messageDeleted"),
                    message: t("app.multiChatActions.theMessageWasDeletedFromThe")
                });
            }
        },
        // Los avisos de Twitch con mensaje (renovación, anuncio) son mensajes reales del chat: también se borran en Twitch.
        async deleteNotice(message) {
            if (!message.id.startsWith(TWITCH_NOTIFICATION_PREFIX)) return;

            await moderate(message.platform, {
                action: "deleteMessage",
                messageId: message.id.slice(TWITCH_NOTIFICATION_PREFIX.length)
            });
        }
    });
}
