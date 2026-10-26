// server/websocket/handlers/SchedulerHandler.ts
import type { WebSocket } from "ws";

import AlertScheduler from "@/server/modules/alerts/AlertScheduler";

import { MessageType } from "@/shared/socket/MessageType";

import manager from "@/server/infrastructure/websocket/manager";

class SchedulerHandler {
    pause() {
        AlertScheduler.pause();

        this.broadcastStatus();
    }

    resume() {
        AlertScheduler.resume();

        this.broadcastStatus();
    }

    getStatus(socket: WebSocket) {
        socket.send(
            JSON.stringify({
                type: MessageType.AlertSchedulerStatus,
                data: {
                    paused: AlertScheduler.isPaused()
                }
            })
        );
    }

    private broadcastStatus() {
        manager.broadcast({
            type: MessageType.AlertSchedulerStatus,
            data: {
                paused: AlertScheduler.isPaused()
            }
        });
    }
}

export default new SchedulerHandler();
