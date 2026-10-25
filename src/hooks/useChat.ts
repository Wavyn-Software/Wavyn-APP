// src/hooks/useChat.ts

"use client";

import useChatSettings from "@/hooks/useChatSettings";
import useOverlayChat from "@/hooks/useOverlayChat";

import { MessageType } from "@/shared/socket/MessageType";

export default function useChat() {
    return useOverlayChat(useChatSettings(), MessageType.ChatSettingsUpdated);
}
