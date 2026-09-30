// server/websocket/handlers/WaChatHandler.ts

import manager from "@/server/infrastructure/websocket/manager";

import { MessageType } from "@/shared/socket/MessageType";

class WaChatHandler {
    settingsUpdated(data: unknown) {
        manager.broadcast({
            type: MessageType.WaChatSettingsUpdated,
            data
        });
    }
}

export default new WaChatHandler();
