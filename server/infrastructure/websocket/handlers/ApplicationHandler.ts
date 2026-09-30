// server/infrastructure/websocket/handlers/ApplicationHandler.ts

import type { WebSocket } from "ws";

import ApplicationStatusService from "@/server/services/ApplicationStatusService";

import manager from "@/server/infrastructure/websocket/manager";
import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";
import { MessageType } from "@/shared/socket/MessageType";
import { createApplicationStatusMessage } from "@/shared/socket/messages/ApplicationStatusMessage";

class ApplicationHandler {
    getStatus(socket: WebSocket) {
        socket.send(JSON.stringify(createApplicationStatusMessage(ApplicationStatusService.getStatus(true))));
    }

    statusUpdated(data: ApplicationStatus) {
        manager.broadcast({
            type: MessageType.ApplicationStatusUpdated,
            data
        });
    }
}

export default new ApplicationHandler();
