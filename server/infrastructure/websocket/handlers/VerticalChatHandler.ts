import manager from "@/server/infrastructure/websocket/manager";
import { MessageType } from "@/shared/socket/MessageType";

class VerticalChatHandler {
    settingsUpdated(data: unknown) {
        manager.broadcast({ type: MessageType.VerticalChatSettingsUpdated, data });
    }
}

export default new VerticalChatHandler();
