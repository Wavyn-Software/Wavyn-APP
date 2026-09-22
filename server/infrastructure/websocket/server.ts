// server/infrastructure/websocket/server.ts

import { WebSocketServer } from "ws";

import { MessageType } from "@/shared/socket/MessageType";

import type { Lifecycle } from "@/server/core/Lifecycle";

import manager from "./manager";

import AlertEngine from "@/server/alerts/AlertEngine";

import ApplicationHandler from "./handlers/ApplicationHandler";

import DashboardHandler from "./handlers/DashboardHandler";

import EventHandler from "./handlers/EventHandler";

import WaChatHandler from "./handlers/WaChatHandler";

import SchedulerHandler from "./handlers/SchedulerHandler";

import EventBus from "@/core/events/EventBus";

import { AppConfig } from "@/config/app";

class WebSocketModule implements Lifecycle {
    private server: WebSocketServer | null = null;

    getServer() {
        return this.server;
    }

    async initialize() {
        if (this.server) {
            return;
        }

        const port = AppConfig.websocket.split(":").pop();

        if (!port) {
            throw new Error("Invalid websocket URL");
        }

        const websocketServer = new WebSocketServer({
            port: Number(port)
        });

        await new Promise<void>((resolve, reject) => {
            websocketServer.once("listening", () => {
                resolve();
            });

            websocketServer.once("error", error => {
                reject(error);
            });
        });

        this.server = websocketServer;

        EventBus.subscribe(event => {
            manager.broadcast(event);
        });

        console.log("🚀 WebSocket iniciado");
        console.log(AppConfig.websocket);

        const dashboardHandlers: Record<string, (data: any) => void> = {
            [MessageType.DashboardFollow]: data => DashboardHandler.follow(data),

            [MessageType.DashboardSubscribe]: data => DashboardHandler.subscribe(data),

            [MessageType.DashboardSubscribeGifted]: data => DashboardHandler.SubscribeGifted(data),

            [MessageType.DashboardRaid]: data =>
                DashboardHandler.raid({
                    platform: data.platform,
                    user: data.user,
                    viewers: data.viewers
                }),

            [MessageType.DashboardTip]: data => DashboardHandler.tip(data),

            [MessageType.DashboardCheer]: data => DashboardHandler.cheer(data),

            [MessageType.DashboardSubscribePrime]: data => DashboardHandler.SubscribePrime(data)
        };

        this.server.on("connection", socket => {
            manager.add(socket);

            socket.on("message", message => {
                const event = JSON.parse(message.toString());

                const dashboardHandler = dashboardHandlers[event.type];

                if (dashboardHandler) {
                    dashboardHandler(event.data);
                    return;
                }

                switch (event.type) {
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

                    case MessageType.ApplicationStatusUpdated:
                        ApplicationHandler.statusUpdated(event.data);
                        break;

                    // Broadcast

                    case MessageType.EventSettingsUpdated:
                        EventHandler.settingsUpdated(event.data);
                        break;

                    case MessageType.WaChatSettingsUpdated:
                        WaChatHandler.settingsUpdated(event.data);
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
