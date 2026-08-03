// server/websocket/handlers/ApplicationHandler.ts

import type { WebSocket } from "ws";

import ApplicationStatusService from "@/server/services/ApplicationStatusService";
import { MessageType } from "@/shared/socket/MessageType";
import manager from "../manager";

class ApplicationHandler {
    getStatus(socket: WebSocket) {
        socket.send(
            JSON.stringify({
                type: MessageType.ApplicationStatus,
                data: ApplicationStatusService.getStatus()
            })
        );
    }

    broadcastStatus() {
        manager.broadcast({
            type: MessageType.ApplicationStatus,
            data: ApplicationStatusService.getStatus()
        });
    }
}

export default new ApplicationHandler();
