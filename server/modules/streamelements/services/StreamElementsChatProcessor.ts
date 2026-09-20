// server/modules/streamelements/services/StreamElementsChatProcessor.ts

import type { ChatMessage } from "@/shared/models/ChatMessage";
import { Platform } from "@/shared/platform/Platform";

import ChatHandler from "@/server/infrastructure/websocket/handlers/ChatHandler";
import KickChatProcessor from "./KickChatProcessor";
import TwitchChatProcessor from "./TwitchChatProcessor";

class StreamElementsChatProcessor {
    private nextSequence = 0;
    private nextToEmit = 0;

    private readonly pending = new Map<number, Promise<ChatMessage | null>>();

    process(platform: Platform, data: unknown) {
        const sequence = this.nextSequence++;

        const promise = this.processMessage(platform, data);

        this.pending.set(sequence, promise);

        void this.emitInOrder();
    }

    private async processMessage(platform: Platform, data: unknown): Promise<ChatMessage | null> {
        switch (platform) {
            case Platform.Twitch:
                return TwitchChatProcessor.process(data);

            case Platform.Kick:
                return KickChatProcessor.process(data);

            case Platform.YouTube:
                console.log("[StreamElementsChatProcessor] YouTube platform is not yet supported. Data:", data);
                return null;
            // return YouTubeChatProcessor.process(data);

            default:
                console.warn(`[StreamElementsChatProcessor] Unsupported platform: ${platform}`);
                return null;
        }
    }

    private async emitInOrder() {
        while (this.pending.has(this.nextToEmit)) {
            const sequence = this.nextToEmit;
            const promise = this.pending.get(sequence);

            if (!promise) {
                break;
            }

            const message = await promise;

            this.pending.delete(sequence);
            this.nextToEmit++;

            if (message) {
                ChatHandler.message(message);
            }
        }
    }
}

export default new StreamElementsChatProcessor();
