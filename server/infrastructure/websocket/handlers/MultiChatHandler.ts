// server/websocket/handlers/MultiChatHandler.ts

import manager from "@/server/infrastructure/websocket/manager";

import { MessageType } from "@/shared/socket/MessageType";

class MultiChatHandler {
    settingsUpdated(data: unknown) {
        manager.broadcast({
            type: MessageType.MultiChatSettingsUpdated,
            data
        });
    }
}

export default new MultiChatHandler();
