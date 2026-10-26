// src/hooks/useChatPersistent.ts

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import useEvent from "@/core/events/useEvent";

import type { ChatMessage } from "@/shared/models/ChatMessage";

import type { Platform } from "@/shared/platform/Platform";

import { MessageType } from "@/shared/socket/MessageType";

import useSocket from "@/core/socket/useSocket";

interface UseChatPersistentOptions {
    onMessageDeleted?: (message: ChatMessage) => void;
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
    const socket = useSocket();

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
        if (!socket.connected) {
            return;
        }

        socket.send({
            type: MessageType.ChatCacheGet,
            data: null
        });
    }, [socket.connected, socket.send]);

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
            const deletedMessages = current.filter(
                message => message.platform === event.platform && message.user.id === event.userId
            );

            for (const message of deletedMessages) {
                onMessageDeletedRef.current?.(message);
            }

            return current.filter(message => !(message.platform === event.platform && message.user.id === event.userId));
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

            socket.send({
                type: MessageType.ChatCacheRemove,
                data: {
                    messageId: id
                }
            });
        },
        [socket.send]
    );

    /*
     * Eliminación manual de todos los mensajes
     * de un usuario.
     */
    const removeByUserId = useCallback(
        (userId: string) => {
            setMessages(current => current.filter(message => message.user.id !== userId));

            socket.send({
                type: MessageType.ChatCacheRemoveByUser,
                data: {
                    userId
                }
            });
        },
        [socket.send]
    );

    /*
     * Limpia toda la caché del servidor (y, con ella, los overlays de chat).
     */
    const clear = useCallback(() => {
        setMessages([]);

        socket.send({
            type: MessageType.ChatCacheClear,
            data: null
        });
    }, [socket.send]);

    return {
        messages,
        remove,
        removeByUserId,
        clear
    };
}
