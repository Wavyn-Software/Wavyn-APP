// src/hooks/useWaChat.ts

"use client";

import useWaChatSettings from "@/hooks/useWaChatSettings";
import useOverlayChat from "@/hooks/useOverlayChat";

import { MessageType } from "@/shared/socket/MessageType";

export default function useWaChat() {
    return useOverlayChat(useWaChatSettings(), MessageType.WaChatSettingsUpdated);
}
