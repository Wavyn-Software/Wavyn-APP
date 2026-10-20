// server/websocket/handlers/SocialMediaHandler.ts

import manager from "@/server/infrastructure/websocket/manager";
import { MessageType } from "@/shared/socket/MessageType";

class SocialMediaHandler {
    settingsUpdated(data: unknown) {
        manager.broadcast({
            type: MessageType.SocialMediaSettingsUpdated,
            data
        });
    }
}

export default new SocialMediaHandler();
