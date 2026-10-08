// server/websocket/handlers/BeRightBackHandler.ts

import manager from "@/server/infrastructure/websocket/manager";
import { MessageType } from "@/shared/socket/MessageType";

class BeRightBackHandler {
    settingsUpdated(data: unknown) {
        manager.broadcast({
            type: MessageType.BeRightBackSettingsUpdated,
            data
        });
    }
}

export default new BeRightBackHandler();
