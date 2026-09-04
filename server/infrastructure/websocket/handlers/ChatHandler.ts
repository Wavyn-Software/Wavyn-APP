// server/infrastructure/websocket/handlers/ChatHandler.ts

import manager from "@/server/infrastructure/websocket/manager";

import { MessageType } from "@/shared/socket/MessageType";

import type { ChatMessage } from "@/shared/models/ChatMessage";

class ChatHandler {
    message(message: ChatMessage) {
        manager.broadcast({
            type: MessageType.ChatMessage,
            data: message
        });
    }
}

export default new ChatHandler();
