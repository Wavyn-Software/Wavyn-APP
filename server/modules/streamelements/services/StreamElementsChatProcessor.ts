// server/modules/streamelements/services/StreamElementsChatProcessor.ts

import type { ChatMessage } from "@/shared/models/ChatMessage";
import { Platform } from "@/shared/platform/Platform";

import ChatHandler from "@/server/infrastructure/websocket/handlers/ChatHandler";
import KickChatProcessor from "./KickChatProcessor";
import TwitchChatProcessor from "./TwitchChatProcessor";
import YouTubeChatProcessor from "./YouTubeChatProcessor";

const PROCESSORS: Partial<Record<Platform, { process(data: unknown): Promise<ChatMessage | null> }>> = {
    [Platform.Twitch]: TwitchChatProcessor,
    [Platform.Kick]: KickChatProcessor,
    [Platform.YouTube]: YouTubeChatProcessor
};

/**
 * Procesa los mensajes de chat en paralelo (resolución de badges,
 * emotes...) pero los emite en el mismo orden en que llegaron.
 */
class StreamElementsChatProcessor {
    private readonly queue: Promise<ChatMessage | null>[] = [];

    private draining = false;

    process(platform: Platform, data: unknown) {
        this.queue.push(this.processMessage(platform, data));

        void this.drain();
    }

    private async processMessage(platform: Platform, data: unknown): Promise<ChatMessage | null> {
        const processor = PROCESSORS[platform];

        if (!processor) {
            console.warn(`[StreamElementsChatProcessor] Unsupported platform: ${platform}`);
            return null;
        }

        try {
            return await processor.process(data);
        } catch (error) {
            // Un mensaje que falla no debe bloquear la cola.
            console.error(`[StreamElementsChatProcessor] Error procesando mensaje de ${platform}:`, error);
            return null;
        }
    }

    /**
     * Solo un bucle de vaciado a la vez: si no, varios bucles
     * esperarían el mismo mensaje y lo emitirían duplicado.
     */
    private async drain() {
        if (this.draining) {
            return;
        }

        this.draining = true;

        try {
            for (let next = this.queue.shift(); next; next = this.queue.shift()) {
                // El orden de emisión es intencionadamente secuencial.
                const message = await next;

                if (message) {
                    ChatHandler.message(message);
                }
            }
        } finally {
            this.draining = false;
        }
    }
}

export default new StreamElementsChatProcessor();
