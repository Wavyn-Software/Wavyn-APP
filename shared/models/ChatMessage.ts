// shared/models/ChatMessage.ts

import type { Platform } from "@/shared/platform/Platform";

export interface ChatMessage {
    id: string;

    platform: Platform;

    user: {
        id: string;
        username: string;
        displayName: string;
        color?: string;
        profileImageUrl?: string;
    };

    timestamp: number;

    badges?: {
        id: string;
        imageUrl?: string;
    }[];

    isSubscriber?: boolean;
    isModerator?: boolean;
    isBroadcaster?: boolean;

    isEmoteType?: boolean;

    /**
     * Canal de origen del mensaje en un chat compartido de Twitch (Stream Together).
     * No existe fuera de un chat compartido.
     */
    source?: {
        id: string;
        login: string;
        displayName: string;
        profileImageUrl?: string;
    };

    /** Chat en directo de YouTube al que pertenece (necesario para responder). */
    liveChatId?: string;

    fragments?: {
        type: "text" | "emote" | "mention" | "link";
        id?: string;
        text: string;
        imageUrl?: string;
        url?: string;
    }[];
}
