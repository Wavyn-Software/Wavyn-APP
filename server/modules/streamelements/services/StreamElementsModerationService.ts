// server/modules/streamelements/services/StreamElementsModerationService.ts

import WebSocket from "ws";

import EventBus from "@/shared/core/events/EventBus";
import type { Platform } from "@/shared/platform/Platform";
import { MessageType } from "@/shared/socket/MessageType";

const REDIS_WS_URL = "wss://redis.xtomanuel.dev";

const MODERATION_CHANNEL = "streamelements:moderation";
const UPDATE_CHANNEL = "wavyn-app:update";

const CHANNELS = [MODERATION_CHANNEL, UPDATE_CHANNEL];

type StreamElementsModerationEvent =
    | {
          type: "delete-message";
          messageId: string;
          broadcast: string;
          platform: Platform;
      }
    | {
          type: "delete-messages";
          userId: string;
          broadcast: string;
          platform: Platform;
      };

type UpdateAvailableEvent = {
    type: "update.available";
    fileName: string;
    version: string;
    timestamp: number;
};

interface RedisMessage {
    channel: string;
    message: string;
}

class StreamElementsModerationService {
    private ws: WebSocket | null = null;

    initialize() {
        if (this.ws) {
            return;
        }

        const params = new URLSearchParams({
            mode: "sub",
            channel: CHANNELS.join(",")
        });

        const url = `${REDIS_WS_URL}/?${params.toString()}`;

        console.log("[WebSocket] Conectando a Redis WS:", url);

        const ws = new WebSocket(url);

        this.ws = ws;

        ws.on("open", () => {
            console.log("[WebSocket] Redis WS conectado");
        });

        ws.on("message", data => {
            try {
                const raw = data.toString();

                const redisMessage = JSON.parse(raw) as RedisMessage;

                if (!CHANNELS.includes(redisMessage.channel) || typeof redisMessage.message !== "string") {
                    return;
                }

                /**
                 * -------------------------------------------------
                 * StreamElements Moderation
                 * -------------------------------------------------
                 */

                if (redisMessage.channel === MODERATION_CHANNEL) {
                    const message = JSON.parse(redisMessage.message) as StreamElementsModerationEvent;

                    EventBus.publish({
                        type: MessageType.StreamElementsModeration,
                        data: message
                    });

                    return;
                }

                /**
                 * -------------------------------------------------
                 * Application Update Available
                 * -------------------------------------------------
                 */

                if (redisMessage.channel === UPDATE_CHANNEL) {
                    const message = JSON.parse(redisMessage.message) as UpdateAvailableEvent;

                    if (message.type !== "update.available") {
                        return;
                    }

                    EventBus.publish({
                        type: MessageType.AplicationUpdateAvailable,
                        data: {
                            fileName: message.fileName,
                            version: message.version,
                            timestamp: message.timestamp
                        }
                    });

                    return;
                }
            } catch (error) {
                console.error("[WebSocket] Error procesando evento:", error);
            }
        });

        ws.on("error", error => {
            console.error("[WebSocket] Redis WS error:", error);
        });

        ws.on("close", (code, reason) => {
            console.log("[WebSocket] Redis WS cerrado:", code, reason.toString());

            if (this.ws === ws) {
                this.ws = null;
            }
        });
    }

    async shutdown() {
        const ws = this.ws;

        if (!ws) {
            return;
        }

        this.ws = null;

        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
            ws.close();
        }

        console.log("[StreamElements Moderation] Redis WS desconectado");
    }
}

export default new StreamElementsModerationService();
