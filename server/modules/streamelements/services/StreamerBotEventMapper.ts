// server/services/StreamerBotEventMapper.ts

import type { AlertEvent } from "@/shared/models/AlertEvent";

export interface StreamerBotEvent {
    type: string;

    payload: Record<string, unknown>;
}

class StreamerBotEventMapper {
    map(event: StreamerBotEvent): AlertEvent | null {
        return {
            type: event.type,

            provider: "streamerbot",

            payload: event.payload
        };
    }
}

export default new StreamerBotEventMapper();
