// server/infrastructure/websocket/handlers/ApplicationHandler.ts

import type { WebSocket } from "ws";

import ApplicationStatusService from "@/server/services/ApplicationStatusService";

import { createApplicationStatusMessage } from "@/shared/socket/messages/ApplicationStatusMessage";

class ApplicationHandler {
    getStatus(socket: WebSocket) {
        socket.send(JSON.stringify(createApplicationStatusMessage(ApplicationStatusService.getStatus(true))));
    }
}

export default new ApplicationHandler();
