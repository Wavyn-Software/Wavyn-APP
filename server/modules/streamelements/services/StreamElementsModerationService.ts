// server/modules/streamelements/services/StreamElementsModerationService.ts

import WebSocket from "ws";

import EventBus from "@/core/events/EventBus";
import type { Platform } from "@/shared/platform/Platform";
import { MessageType } from "@/shared/socket/MessageType";

const REDIS_WS_URL = "wss://redis.xtomanuel.dev";
const CHANNEL = "streamelements:moderation";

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
            channel: CHANNEL
        });

        const url = `${REDIS_WS_URL}/?${params.toString()}`;

        console.log("[StreamElements Moderation] Conectando a Redis WS:", url);

        const ws = new WebSocket(url);

        this.ws = ws;

        ws.on("open", () => {
            console.log("[StreamElements Moderation] Redis WS conectado");
        });

        ws.on("message", data => {
            try {
                const raw = data.toString();

                // console.log("[StreamElements Moderation] Redis WS mensaje recibido:", raw);

                const redisMessage = JSON.parse(raw) as RedisMessage;

                if (redisMessage.channel !== CHANNEL || typeof redisMessage.message !== "string") {
                    return;
                }

                const moderation = JSON.parse(redisMessage.message) as StreamElementsModerationEvent;

                // console.log("[StreamElements Moderation] Publicando evento:", moderation);

                EventBus.publish({
                    type: MessageType.StreamElementsModeration,
                    data: moderation
                });
            } catch (error) {
                console.error("[StreamElements Moderation] Error procesando evento:", error);
            }
        });

        ws.on("error", error => {
            console.error("[StreamElements Moderation] Redis WS error:", error);
        });

        ws.on("close", (code, reason) => {
            console.log("[StreamElements Moderation] Redis WS cerrado:", code, reason.toString());

            if (this.ws === ws) {
                this.ws = null;
            }
        });
    }

    async shutdown() {
        console.log("[StreamElements Moderation] shutdown() INICIO");

        const ws = this.ws;

        if (!ws) {
            console.log("[StreamElements Moderation] No hay WebSocket activo");
            return;
        }

        this.ws = null;

        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
            console.log("[StreamElements Moderation] Ejecutando ws.terminate()...");

            ws.terminate();

            console.log("[StreamElements Moderation] ws.terminate() terminado");
        }

        console.log("[StreamElements Moderation] Redis WS desconectado");
    }
}

export default new StreamElementsModerationService();
