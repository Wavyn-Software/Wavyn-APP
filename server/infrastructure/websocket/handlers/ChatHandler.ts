// server/infrastructure/websocket/handlers/ChatHandler.ts

import EventBus from "@/server/core/events/EventBus";

import { MessageType } from "@/shared/socket/MessageType";

import manager from "@/server/infrastructure/websocket/manager";

import type { ChatMessage } from "@/shared/models/ChatMessage";

class ChatHandler {
    message(message: ChatMessage) {
        EventBus.publish({
            type: MessageType.ChatMessage,
            data: message
        });
    }

    settingsUpdated(data: unknown) {
        manager.broadcast({
            type: MessageType.ChatSettingsUpdated,
            data
        });
    }
}

export default new ChatHandler();
