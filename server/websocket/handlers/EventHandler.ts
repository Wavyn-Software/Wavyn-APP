// server/websocket/handlers/EventHandler.ts

import manager from "@/server/websocket/manager";
import { MessageType } from "@/shared/socket/MessageType";

class EventHandler {
    settingsUpdated(data: unknown) {
        manager.broadcast({
            type: MessageType.EventSettingsUpdated,
            data
        });
    }
}

export default new EventHandler();
