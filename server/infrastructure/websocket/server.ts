// server/infrastructure/websocket/server.ts

import { type WebSocket, WebSocketServer } from "ws";

import { MessageType } from "@/shared/socket/MessageType";
import type { SocketMessage } from "@/shared/socket/SocketMessage";

import type { Lifecycle } from "@/server/core/Lifecycle";

import manager from "./manager";

import AlertEngine from "@/server/alerts/AlertEngine";

import ApplicationHandler from "./handlers/ApplicationHandler";
import DashboardHandler from "./handlers/DashboardHandler";
import SchedulerHandler from "./handlers/SchedulerHandler";

import EventBus from "@/server/core/events/EventBus";

import ChatCache from "@/server/cache/ChatCache";

import CoreEventBus from "@/shared/core/events/EventBus";

import { AppConfig } from "@/config/app";

import type { ChatMessage } from "@/shared/models/ChatMessage";

type MessageHandler = (data: any, socket: WebSocket, clientId: string) => void;

/**
 * Mensajes que un cliente envía y el servidor reenvía tal cual a
 * todos los clientes (p. ej. un panel que actualiza los ajustes
 * de un overlay).
 */
const RELAYED_MESSAGES: readonly MessageType[] = [
    MessageType.ApplicationStatusUpdated,
    MessageType.EventSettingsUpdated,
    MessageType.SocialMediaSettingsUpdated,
    MessageType.ChatSettingsUpdated,
    MessageType.WaChatSettingsUpdated,
    MessageType.LinealChatSettingsUpdated,
    MessageType.MultiChatSettingsUpdated,
    MessageType.VerticalChatSettingsUpdated,
    MessageType.StartingSoonSettingsUpdated,
    MessageType.EndingSettingsUpdated,
    MessageType.BeRightBackSettingsUpdated
];

function send(socket: WebSocket, message: SocketMessage) {
    socket.send(JSON.stringify(message));
}

const HANDLERS: Partial<Record<string, MessageHandler>> = {
    // Dashboard
    [MessageType.DashboardFollow]: data => DashboardHandler.follow(data),
    [MessageType.DashboardSubscribe]: data => DashboardHandler.subscribe(data),
    [MessageType.DashboardSubscribeGifted]: data => DashboardHandler.SubscribeGifted(data),
    [MessageType.DashboardRaid]: data =>
        DashboardHandler.raid({ platform: data.platform, user: data.user, viewers: data.viewers }),
    [MessageType.DashboardTip]: data => DashboardHandler.tip(data),
    [MessageType.DashboardCheer]: data => DashboardHandler.cheer(data),
    [MessageType.DashboardSubscribePrime]: data => DashboardHandler.SubscribePrime(data),

    // Overlay de alertas
    [MessageType.AlertOverlayConnect]: (_data, _socket, clientId) => manager.setAlertOverlayConnected(clientId, true),
    [MessageType.AlertOverlayDisconnect]: (_data, _socket, clientId) => manager.setAlertOverlayConnected(clientId, false),
    [MessageType.AlertOverlayGetStatus]: (_data, socket) =>
        send(socket, { type: MessageType.AlertOverlayStatus, data: { connected: manager.hasAlertOverlayClient() } }),
    [MessageType.AlertAudioEnded]: data => AlertEngine.audioEnded(data.id),

    // Chat
    [MessageType.ChatCacheGet]: (_data, socket) => send(socket, { type: MessageType.ChatCacheState, data: ChatCache.getAll() }),
    [MessageType.ChatCacheRemove]: data => ChatCache.removeById(data.messageId),
    [MessageType.ChatCacheRemoveByUser]: data => ChatCache.removeByUserId(data.userId),
    [MessageType.ChatCacheClear]: () => ChatCache.clear(),

    // Scheduler
    [MessageType.AlertSchedulerPause]: () => SchedulerHandler.pause(),
    [MessageType.AlertSchedulerResume]: () => SchedulerHandler.resume(),
    [MessageType.AlertSchedulerGetStatus]: (_data, socket) => SchedulerHandler.getStatus(socket),

    // Application
    [MessageType.ApplicationGetStatus]: (_data, socket) => ApplicationHandler.getStatus(socket),

    ...Object.fromEntries(RELAYED_MESSAGES.map(type => [type, (data: unknown) => manager.broadcast({ type, data })] as const))
};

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
            websocketServer.once("listening", () => resolve());
            websocketServer.once("error", error => reject(error));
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

        this.server.on("connection", socket => {
            const clientId = manager.add(socket);

            socket.on("message", message => {
                let event: SocketMessage;

                try {
                    event = JSON.parse(message.toString()) as SocketMessage;
                } catch {
                    console.warn("[WebSocket] Mensaje no válido recibido.");
                    return;
                }

                try {
                    HANDLERS[event.type]?.(event.data, socket, clientId);
                } catch (error) {
                    console.error(`[WebSocket] Error procesando "${event.type}":`, error);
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
