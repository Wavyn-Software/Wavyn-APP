// server/infrastructure/websocket/server.ts

import { type WebSocket, WebSocketServer } from "ws";

import { MessageType } from "@/shared/socket/MessageType";
import type { SocketMessage } from "@/shared/socket/SocketMessage";
import { OVERLAYS } from "@/shared/overlays/OverlayRegistry";

import type { Lifecycle } from "@/server/core/Lifecycle";

import manager from "./manager";

import AlertEngine from "@/server/modules/alerts/AlertEngine";
import AlertScheduler from "@/server/modules/alerts/AlertScheduler";
import AlertService from "@/server/modules/alerts/services/AlertService";
import StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";

import ApplicationHandler from "./handlers/ApplicationHandler";
import SchedulerHandler from "./handlers/SchedulerHandler";

import EventBus from "@/server/events/EventBus";

import ChatCache from "@/server/modules/chat/ChatCache";


import { AppConfig } from "@/config/app";

import type { ChatMessage } from "@/shared/models/ChatMessage";

type MessageHandler = (data: any, socket: WebSocket, clientId: string) => void;

/**
 * Mensajes del panel que crean una alerta de prueba de cada tipo.
 */
const TEST_ALERTS: Partial<Record<MessageType, StreamElementsEventType>> = {
    [MessageType.DashboardFollow]: StreamElementsEventType.Follow,
    [MessageType.DashboardSubscribe]: StreamElementsEventType.Subscribe,
    [MessageType.DashboardSubscribeGifted]: StreamElementsEventType.SubscribeGifted,
    [MessageType.DashboardSubscribePrime]: StreamElementsEventType.SubscribePrime,
    [MessageType.DashboardRaid]: StreamElementsEventType.Raid,
    [MessageType.DashboardTip]: StreamElementsEventType.Tip,
    [MessageType.DashboardCheer]: StreamElementsEventType.Cheer,
    [MessageType.DashboardRedemption]: StreamElementsEventType.Redemption,
    [MessageType.DashboardKicks]: StreamElementsEventType.Kicks
};

/**
 * Mensajes que un cliente envía y el servidor reenvía tal cual a
 * todos los clientes (p. ej. un panel que actualiza los ajustes
 * de un overlay).
 */
const RELAYED_MESSAGES: readonly MessageType[] = [
    MessageType.ApplicationStatusUpdated,
    ...Object.values(OVERLAYS).map(overlay => overlay.updatedMessage)
];

function send(socket: WebSocket, message: SocketMessage) {
    socket.send(JSON.stringify(message));
}

/**
 * Tras un cambio en la caché del chat hecho desde un panel (borrar o limpiar),
 * se envía a todos los clientes para que los overlays también lo reflejen.
 */
function broadcastChatCache() {
    manager.broadcast({ type: MessageType.ChatCacheState, data: ChatCache.getAll() });
}

const HANDLERS: Partial<Record<string, MessageHandler>> = {
    // Alertas de prueba del panel
    ...Object.fromEntries(
        Object.entries(TEST_ALERTS).map(([messageType, alertType]) => [messageType, (data: any) => AlertService.createTest(alertType, data)])
    ),

    // Overlay de alertas
    [MessageType.AlertOverlayConnect]: (_data, _socket, clientId) => {
        manager.setAlertOverlayConnected(clientId, true);
        AlertScheduler.notify();
    },
    [MessageType.AlertOverlayDisconnect]: (_data, _socket, clientId) => manager.setAlertOverlayConnected(clientId, false),
    [MessageType.AlertOverlayGetStatus]: (_data, socket) =>
        send(socket, { type: MessageType.AlertOverlayStatus, data: { connected: manager.hasAlertOverlayClient() } }),
    [MessageType.AlertAudioEnded]: data => AlertEngine.audioEnded(data.id),

    // Chat
    [MessageType.ChatCacheGet]: (_data, socket) => send(socket, { type: MessageType.ChatCacheState, data: ChatCache.getAll() }),
    [MessageType.ChatCacheRemove]: data => {
        if (ChatCache.removeById(data.messageId)) broadcastChatCache();
    },
    [MessageType.ChatCacheRemoveByUser]: data => {
        if (ChatCache.removeByUserId(data.userId).length > 0) broadcastChatCache();
    },
    [MessageType.ChatCacheClear]: () => {
        ChatCache.clear();
        broadcastChatCache();
    },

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

        manager.setHosting(true);

        /*
         * Mensajes del servidor para los clientes. La caché del chat
         * se mantiene al día antes de reenviarlos.
         */
        EventBus.subscribe(event => {
            if (event.type === MessageType.ChatMessage) {
                ChatCache.add(event.data as ChatMessage);
            }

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

        manager.setHosting(false);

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
