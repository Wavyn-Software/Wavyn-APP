// server/websocket/handlers/EventHandler.ts

import { MessageType } from "@/shared/socket/MessageType";
import manager from "../manager";

class EventHandler {
    settingsUpdated(data: unknown) {
        manager.broadcast({
            type: MessageType.EventSettingsUpdated,
            data
        });
    }
}

export default new EventHandler();
