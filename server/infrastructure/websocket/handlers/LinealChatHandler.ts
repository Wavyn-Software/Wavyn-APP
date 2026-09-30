// server/websocket/handlers/LinealChatHandler.ts

import manager from "@/server/infrastructure/websocket/manager";

import { MessageType } from "@/shared/socket/MessageType";

class LinealChatHandler {
    settingsUpdated(data: unknown) {
        manager.broadcast({
            type: MessageType.LinealChatSettingsUpdated,
            data
        });
    }
}

export default new LinealChatHandler();
