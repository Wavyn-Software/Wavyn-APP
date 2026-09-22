// server/infrastructure/websocket/handlers/ChatHandler.ts

import EventBus from "@/server/core/events/EventBus";

import { MessageType } from "@/shared/socket/MessageType";

import type { ChatMessage } from "@/shared/models/ChatMessage";

class ChatHandler {
    message(message: ChatMessage) {
        EventBus.publish({
            type: MessageType.ChatMessage,
            data: message
        });
    }
}

export default new ChatHandler();
