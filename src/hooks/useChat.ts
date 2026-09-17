// src/hooks/useChat.ts

"use client";

import { useCallback, useMemo, useState } from "react";

import useEvent from "@/core/events/useEvent";
import useApplicationStatus from "@/hooks/useApplicationStatus";

import type { ChatMessage } from "@/shared/models/ChatMessage";

import { Platform } from "@/shared/platform/Platform";
import { MessageType } from "@/shared/socket/MessageType";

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

export default function useChat() {
    const [messages, setMessages] = useState<ChatMessage[]>([]);

    const { status } = useApplicationStatus();

    const twitchBroadcast = status?.streamElements[Platform.Twitch]?.user?.login ?? null;

    const kickBroadcast = status?.streamElements[Platform.Kick]?.user?.login ?? null;

    const youtubeBroadcast = status?.streamElements[Platform.YouTube]?.user?.login ?? null;

    const broadcasters = useMemo(
        () => ({
            [Platform.Twitch]: twitchBroadcast,
            [Platform.Kick]: kickBroadcast,
            [Platform.YouTube]: youtubeBroadcast
        }),
        [twitchBroadcast, kickBroadcast, youtubeBroadcast]
    );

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
            const configuredBroadcast = broadcasters[event.platform];

            if (!configuredBroadcast) {
                return;
            }

            if (event.broadcast !== configuredBroadcast) {
                return;
            }

            // console.log("[useChat] Moderación aceptada:", event);

            if (event.type === "delete-message") {
                remove(event.messageId);
                return;
            }

            if (event.type === "delete-messages") {
                removeByUserId(event.userId);
            }
        },
        [broadcasters, remove, removeByUserId]
    );

    useEvent<StreamElementsModerationEvent>(MessageType.StreamElementsModeration, handleModeration);

    return {
        messages,
        remove,
        removeByUserId,
        clear
    };
}
