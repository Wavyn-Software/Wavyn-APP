// src/hooks/useLinealChat.ts

"use client";

import useLinealChatSettings from "@/hooks/useLinealChatSettings";
import useOverlayChat from "@/hooks/useOverlayChat";

import { MessageType } from "@/shared/socket/MessageType";

export default function useLinealChat() {
    return useOverlayChat(useLinealChatSettings(), MessageType.LinealChatSettingsUpdated);
}
