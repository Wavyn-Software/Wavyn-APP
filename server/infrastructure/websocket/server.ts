// server/infrastructure/websocket/server.ts

import { WebSocketServer } from "ws";

import { MessageType } from "@/shared/socket/MessageType";

import type { Lifecycle } from "@/server/core/Lifecycle";

import manager from "./manager";

import AlertEngine from "@/server/alerts/AlertEngine";

import ApplicationHandler from "./handlers/ApplicationHandler";

import DashboardHandler from "./handlers/DashboardHandler";

import EventHandler from "./handlers/EventHandler";

import SocialMediaHandler from "./handlers/SocialMediaHandler";

import ChatHandler from "./handlers/ChatHandler";
import LinealChatHandler from "./handlers/LinealChatHandler";
import MultiChatHandler from "./handlers/MultiChatHandler";
import VerticalChatHandler from "./handlers/VerticalChatHandler";
import WaChatHandler from "./handlers/WaChatHandler";

import StartingSoonHandler from "./handlers/StartingSoonHandler";
import EndingHandler from "./handlers/EndingHandler";
import BeRightBackHandler from "./handlers/BeRightBackHandler";

import SchedulerHandler from "./handlers/SchedulerHandler";

import EventBus from "@/server/core/events/EventBus";

import ChatCache from "@/server/cache/ChatCache";

import CoreEventBus from "@/shared/core/events/EventBus";

import { AppConfig } from "@/config/app";

import type { ChatMessage } from "@/shared/models/ChatMessage";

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

        /*
         * Eventos SocketMessage.
         */
        EventBus.subscribe(event => {
            if (event.type === MessageType.ChatMessage) {
                ChatCache.add(event.data as ChatMessage);
            }

            manager.broadcast(event);
        });

        /*
         * Eventos internos del sistema.
         */
        CoreEventBus.subscribe(event => {
            if (event.type === MessageType.StreamElementsModeration) {
                const moderation = event.data as {
                    type: "delete-message" | "delete-messages";
                    messageId?: string;
                    userId?: string;
                    platform?: ChatMessage["platform"];
                };

                if (moderation.type === "delete-message" && moderation.messageId && moderation.platform) {
                    ChatCache.remove(moderation.platform, moderation.messageId);
                }

                if (moderation.type === "delete-messages" && moderation.userId && moderation.platform) {
                    ChatCache.removeByUser(moderation.platform, moderation.userId);
                }
            }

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
            const clientId = manager.add(socket);

            socket.on("message", message => {
                const event = JSON.parse(message.toString());

                const dashboardHandler = dashboardHandlers[event.type];

                if (dashboardHandler) {
                    dashboardHandler(event.data);

                    return;
                }

                switch (event.type) {
                    case MessageType.AlertOverlayConnect:
                        manager.setAlertOverlayConnected(clientId, true);
                        break;

                    case MessageType.AlertOverlayDisconnect:
                        manager.setAlertOverlayConnected(clientId, false);
                        break;

                    case MessageType.AlertOverlayGetStatus:
                        socket.send(
                            JSON.stringify({
                                type: MessageType.AlertOverlayStatus,
                                data: { connected: manager.hasAlertOverlayClient() }
                            })
                        );
                        break;

                    // Chat

                    case MessageType.ChatCacheGet: {
                        socket.send(
                            JSON.stringify({
                                type: MessageType.ChatCacheState,
                                data: ChatCache.getAll()
                            })
                        );

                        break;
                    }

                    case MessageType.ChatCacheRemove: {
                        ChatCache.removeById(event.data.messageId);

                        break;
                    }

                    case MessageType.ChatCacheRemoveByUser: {
                        ChatCache.removeByUserId(event.data.userId);

                        break;
                    }

                    case MessageType.ChatCacheClear: {
                        ChatCache.clear();

                        break;
                    }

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

                    // Event

                    case MessageType.EventSettingsUpdated:
                        EventHandler.settingsUpdated(event.data);

                        break;

                    // Social Media

                    case MessageType.SocialMediaSettingsUpdated:
                        SocialMediaHandler.settingsUpdated(event.data);

                        break;

                    // Chat

                    case MessageType.WaChatSettingsUpdated:
                        WaChatHandler.settingsUpdated(event.data);

                        break;

                    case MessageType.ChatSettingsUpdated:
                        ChatHandler.settingsUpdated(event.data);

                        break;

                    case MessageType.LinealChatSettingsUpdated:
                        LinealChatHandler.settingsUpdated(event.data);

                        break;

                    case MessageType.MultiChatSettingsUpdated:
                        MultiChatHandler.settingsUpdated(event.data);

                        break;

                    case MessageType.VerticalChatSettingsUpdated:
                        VerticalChatHandler.settingsUpdated(event.data);

                        break;

                    // Overlay

                    case MessageType.StartingSoonSettingsUpdated:
                        StartingSoonHandler.settingsUpdated(event.data);

                        break;

                    case MessageType.EndingSettingsUpdated:
                        EndingHandler.settingsUpdated(event.data);

                        break;

                    case MessageType.BeRightBackSettingsUpdated:
                        BeRightBackHandler.settingsUpdated(event.data);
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
