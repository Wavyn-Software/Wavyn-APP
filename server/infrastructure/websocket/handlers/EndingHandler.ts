// server/websocket/handlers/EndingHandler.ts

import manager from "@/server/infrastructure/websocket/manager";
import { MessageType } from "@/shared/socket/MessageType";

class EndingHandler {
    settingsUpdated(data: unknown) {
        manager.broadcast({
            type: MessageType.EndingSettingsUpdated,
            data
        });
    }
}

export default new EndingHandler();
