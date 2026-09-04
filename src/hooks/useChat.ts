// src/hooks/useChat.ts

"use client";

import { useCallback, useState } from "react";

import useEvent from "@/core/events/useEvent";

import type { ChatMessage } from "@/shared/models/ChatMessage";
import { MessageType } from "@/shared/socket/MessageType";

export default function useChat() {
    const [messages, setMessages] = useState<ChatMessage[]>([]);

    useEvent<ChatMessage>(MessageType.ChatMessage, message => {
        setMessages(current => [...current, message]);
    });

    const remove = useCallback((id: string) => {
        setMessages(current => current.filter(message => message.id !== id));
    }, []);

    const clear = useCallback(() => {
        setMessages([]);
    }, []);

    return {
        messages,
        remove,
        clear
    };
}
