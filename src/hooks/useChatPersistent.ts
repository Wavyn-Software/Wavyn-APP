// src/hooks/useChatPersistent.ts

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import useEvent from "@/core/events/useEvent";

import type { ChatMessage } from "@wavyn/core/shared/ChatMessage";
import type { RedemptionUpdate } from "@/shared/models/Redemption";

import type { Platform } from "@wavyn/core/shared/Platform";

import { MessageType } from "@/shared/socket/MessageType";

import useSocket from "@/core/socket/useSocket";

interface UseChatPersistentOptions {
    onMessageDeleted?: (message: ChatMessage) => void;

    /**
     * Incluir los avisos de la plataforma (suscripciones, regalos, canjes...). Solo los muestra el Multi Chat: los overlays
     * de chat enseñan únicamente lo que escriben los usuarios.
     */
    includeSystem?: boolean;
}

type StreamElementsModerationEvent =
    | {
          type: "delete-message";
          messageId: string;
          broadcast: string;
          platform: Platform;
      }
    | {
          type: "delete-messages";
          userId: string;
          broadcast: string;
          platform: Platform;
      };

export default function useChatPersistent(options: UseChatPersistentOptions = {}) {
    const { connected, send } = useSocket();

    const [messages, setMessages] = useState<ChatMessage[]>([]);

    const onMessageDeletedRef = useRef<UseChatPersistentOptions["onMessageDeleted"]>(options.onMessageDeleted);

    useEffect(() => {
        onMessageDeletedRef.current = options.onMessageDeleted;
    }, [options.onMessageDeleted]);

    /*
     * Cuando el WebSocket está conectado,
     * solicitamos al servidor el contenido
     * actual de la caché.
     */
    useEffect(() => {
        if (!connected) {
            return;
        }

        send({
            type: MessageType.ChatCacheGet,
            data: null
        });
    }, [connected, send]);

    /*
     * Estado de la caché del servidor: al conectar y cada vez que
     * un panel borra mensajes o limpia el chat.
     */
    useEvent<ChatMessage[]>(MessageType.ChatCacheState, cachedMessages => {
        setMessages(cachedMessages);
    });

    /*
     * Nuevos mensajes de chat.
     */
    useEvent<ChatMessage>(MessageType.ChatMessage, message => {
        setMessages(current => {
            /*
             * Evitamos duplicados si el mismo
             * mensaje llega más de una vez.
             */
            if (current.some(existing => existing.id === message.id)) {
                return current;
            }

            return [...current, message];
        });
    });

    /*
     * Un canje se ha completado o rechazado (desde aquí, otro panel o la propia plataforma).
     */
    useEvent<RedemptionUpdate>(MessageType.RedemptionUpdated, update => {
        setMessages(current =>
            current.map(message =>
                message.platform === update.platform && message.event?.redemption?.id === update.id
                    ? {
                          ...message,
                          event: { ...message.event, redemption: { ...message.event.redemption, status: update.status } }
                      }
                    : message
            )
        );
    });

    /*
     * Eliminaciones de StreamElements.
     */
    useEvent<StreamElementsModerationEvent>(MessageType.StreamElementsModeration, event => {
        if (event.type === "delete-message") {
            setMessages(current => {
                const deletedMessages = current.filter(
                    message => message.id === event.messageId && message.platform === event.platform
                );

                for (const message of deletedMessages) {
                    onMessageDeletedRef.current?.(message);
                }

                return current.filter(message => !(message.id === event.messageId && message.platform === event.platform));
            });

            return;
        }

        setMessages(current => {
            // Los canjes de puntos se quedan (se pueden seguir completando o rechazando), como en la caché del servidor.
            const isDeleted = (message: ChatMessage) =>
                message.platform === event.platform && message.user.id === event.userId && !message.event?.redemption;

            const deletedMessages = current.filter(isDeleted);

            for (const message of deletedMessages) {
                onMessageDeletedRef.current?.(message);
            }

            return current.filter(message => !isDeleted(message));
        });
    });

    /*
     * Eliminación manual de un mensaje.
     *
     * También se elimina de la caché del servidor, que avisa al resto de clientes.
     */
    const remove = useCallback(
        (id: string) => {
            setMessages(current => current.filter(message => message.id !== id));

            send({
                type: MessageType.ChatCacheRemove,
                data: {
                    messageId: id
                }
            });
        },
        [send]
    );

    /*
     * Eliminación manual de todos los mensajes
     * de un usuario.
     */
    const removeByUserId = useCallback(
        (userId: string) => {
            // Los canjes de puntos se quedan (como en la caché del servidor).
            setMessages(current => current.filter(message => message.user.id !== userId || Boolean(message.event?.redemption)));

            send({
                type: MessageType.ChatCacheRemoveByUser,
                data: {
                    userId
                }
            });
        },
        [send]
    );

    /*
     * Limpia toda la caché del servidor (y, con ella, los overlays de chat).
     */
    const clear = useCallback(() => {
        setMessages([]);

        send({
            type: MessageType.ChatCacheClear,
            data: null
        });
    }, [send]);

    const includeSystem = options.includeSystem ?? false;

    const visibleMessages = useMemo(
        () => (includeSystem ? messages : messages.filter(message => !message.system)),
        [messages, includeSystem]
    );

    return {
        messages: visibleMessages,
        remove,
        removeByUserId,
        clear
    };
}
