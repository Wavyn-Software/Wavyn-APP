// server/websocket/handlers/StartingSoonHandler.ts

import manager from "@/server/infrastructure/websocket/manager";
import { MessageType } from "@/shared/socket/MessageType";

class StartingSoonHandler {
    settingsUpdated(data: unknown) {
        manager.broadcast({
            type: MessageType.StartingSoonSettingsUpdated,
            data
        });
    }
}

export default new StartingSoonHandler();
