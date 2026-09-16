// src/hooks/useChat.ts

"use client";

import { useCallback, useState } from "react";

import useEvent from "@/core/events/useEvent";

import type { ChatMessage } from "@/shared/models/ChatMessage";

import { MessageType } from "@/shared/socket/MessageType";

type StreamElementsModerationEvent =
    | {
          type: "delete-message";
          messageId: string;
          broadcast: string;
          platform: string;
      }
    | {
          type: "delete-messages";
          userId: string;
          broadcast: string;
          platform: string;
      };

export default function useChat() {
    const [messages, setMessages] = useState<ChatMessage[]>([]);

    useEvent<ChatMessage>(MessageType.ChatMessage, message => {
        setMessages(current => [...current, message]);
    });

    const remove = useCallback((id: string) => {
        setMessages(current => current.filter(message => message.id !== id));
    }, []);

    const removeByUserId = useCallback((userId: string) => {
        setMessages(current => current.filter(message => message.user.id !== userId));
    }, []);

    const clear = useCallback(() => {
        setMessages([]);
    }, []);

    const handleModeration = useCallback(
        (event: StreamElementsModerationEvent) => {
            if (event.type === "delete-message") {
                remove(event.messageId);
                return;
            }

            if (event.type === "delete-messages") {
                removeByUserId(event.userId);
            }
        },
        [remove, removeByUserId]
    );

    useEvent<StreamElementsModerationEvent>(MessageType.StreamElementsModeration, handleModeration);

    return {
        messages,
        remove,
        removeByUserId,
        clear
    };
}
