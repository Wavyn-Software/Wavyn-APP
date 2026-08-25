// server/infrastructure/websocket/server.ts

import { WebSocketServer } from "ws";

import { MessageType } from "@/shared/socket/MessageType";

import type { Lifecycle } from "@/server/core/Lifecycle";

import manager from "./manager";

import AlertEngine from "@/server/alerts/AlertEngine";
import ApplicationHandler from "./handlers/ApplicationHandler";
import DashboardHandler from "./handlers/DashboardHandler";
import EventHandler from "./handlers/EventHandler";
import SchedulerHandler from "./handlers/SchedulerHandler";

class WebSocketModule implements Lifecycle {
    private server: WebSocketServer | null = null;

    initialize() {
        if (this.server) {
            return;
        }

        this.server = new WebSocketServer({
            port: 5181
        });

        console.log("🚀 WebSocket iniciado");
        console.log("ws://localhost:5181");

        this.server.on("connection", socket => {
            manager.add(socket);

            socket.on("message", message => {
                const event = JSON.parse(message.toString());

                switch (event.type) {
                    // Dashboard
                    case MessageType.DashboardFollow:
                        DashboardHandler.follow(event.data.platform, event.data.user);
                        break;

                    case MessageType.DashboardSubscribe:
                        DashboardHandler.subscribe(event.data.platform, event.data.user, event.data.months, event.data.tier);
                        break;

                    case MessageType.DashboardRaid:
                        DashboardHandler.raid(event.data.platform, event.data.user, event.data.viewers);
                        break;

                    case MessageType.DashboardTip:
                        DashboardHandler.tip(event.data.platform, event.data.user, event.data.amount, event.data.currency);
                        break;

                    case MessageType.DashboardCheer:
                        DashboardHandler.cheer(event.data.platform, event.data.user, event.data.bits);
                        break;

                    case MessageType.DashboardGiftedSubscription:
                        DashboardHandler.giftedSubscription(event.data.platform, event.data.user, event.data.count);
                        break;

                    case MessageType.DashboardPrimeSubscription:
                        DashboardHandler.primeSubscription(
                            event.data.platform,
                            event.data.user,
                            event.data.months,
                            event.data.tier
                        );
                        break;

                    // Alertas
                    case MessageType.AlertAudioEnded:
                        AlertEngine.audioEnded(event.data.id);
                        break;

                    // Scheduler
                    case MessageType.AlertSchedulerPause:
                        SchedulerHandler.pause();
                        break;

                    case MessageType.AlertSchedulerResume:
                        SchedulerHandler.resume();
                        break;

                    case MessageType.AlertSchedulerGetStatus:
                        SchedulerHandler.getStatus(socket);
                        break;

                    // Application
                    case MessageType.ApplicationGetStatus:
                        ApplicationHandler.getStatus(socket);
                        break;

                    // Broadcast
                    case MessageType.EventSettingsUpdated:
                        EventHandler.settingsUpdated(event.data);
                        break;
                }
            });
        });
    }

    async shutdown() {
        const server = this.server;

        if (!server) {
            return;
        }

        this.server = null;

        for (const client of server.clients) {
            client.close();
        }

        await new Promise<void>((resolve, reject) => {
            server.close(error => {
                if (error) {
                    reject(error);
                    return;
                }

                resolve();
            });
        });

        console.log("🛑 WebSocket cerrado");
    }
}

export default new WebSocketModule();
