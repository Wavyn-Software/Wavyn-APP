// src/components/MultiChat/multiChatActions.ts

import { useState } from "react";

import type { ChatViewActions } from "@wavyn/core/components/MultiChat/ChatView";
import { type PinActions, usePinnedMessage as useCorePinnedMessage } from "@wavyn/core/components/MultiChat/useMultiChatActions";
import type { UserCardInfo } from "@wavyn/core/components/MultiChat/useUserCard";
import { ApiError, apiRequest } from "@wavyn/core/lib/api";
import type { AutoModMessage } from "@wavyn/core/shared/AutoModMessage";
import { Platform } from "@wavyn/core/shared/Platform";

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

/** Mensajes de Twitch retenidos por AutoMod (llegan por el socket de Wavyn), pendientes de aprobar o rechazar. */
export function useAutoModQueue() {
    const [heldMessages, setHeldMessages] = useState<AutoModMessage[]>([]);

    useEvent<AutoModMessage>(MessageType.AutoModMessageHeld, message => {
        setHeldMessages(current => (current.some(item => item.id === message.id) ? current : [...current, message]));
    });

    return {
        heldMessages,
        resolveHeld: (messageId: string) => setHeldMessages(current => current.filter(item => item.id !== messageId))
    };
}

/** Id de los avisos de Twitch (TwitchEventProcessor): tras el prefijo, el id real del mensaje del chat. */
const TWITCH_NOTIFICATION_PREFIX = "notification:twitch:";

/** Las acciones del chat, con la cuenta conectada de cada plataforma. */
export const CHAT_ACTIONS: ChatViewActions = {
    reply: replyToMessage,
    moderate,
    decideAutoMod: (message, decision) =>
        moderate(Platform.Twitch, { action: "automod", messageId: message.id, decision, heldMessage: message }),
    // Los avisos de Twitch con mensaje (renovación, anuncio) son mensajes reales del chat: también se borran en Twitch.
    async deleteNotice(message) {
        if (!message.id.startsWith(TWITCH_NOTIFICATION_PREFIX)) return;

        await moderate(message.platform, {
            action: "deleteMessage",
            messageId: message.id.slice(TWITCH_NOTIFICATION_PREFIX.length)
        });
    },
    // La ficha entera (datos, sanciones y mensajes), en una sola petición.
    loadUserInfo: ({ platform, user }) =>
        apiRequest<UserCardInfo>(
            `/api/chat/user?${new URLSearchParams({ platform, userId: user.id, username: user.username ?? "" })}`
        )
};
