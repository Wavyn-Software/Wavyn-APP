// shared/models/ChatOverlaySettings.ts

import { type ChatEventSettings, DEFAULT_CHAT_EVENT_SETTINGS } from "@/shared/models/ChatEventSettings";
import type { HorizontalAlignment } from "@wavyn/core/shared/Alignment";
import { type CustomOverlaySettings, DEFAULT_CUSTOM_OVERLAY_SETTINGS } from "@/shared/models/CustomOverlaySettings";

export interface ChatOverlaySettings {
    broadcasterBubbleColor: string;
    broadcasterBadgeHeight: number;
    broadcasterBubbleOpacity: number;
    broadcasterBubblePosition: HorizontalAlignment;

    viewerBubbleColor: string;
    viewerBadgeHeight: number;
    viewerBubbleOpacity: number;
    viewerBubblePosition: HorizontalAlignment;

    messageBubbleColor: string;
    messageBubbleOpacity: number;
    messageBubblePosition: HorizontalAlignment;

    authorStyle: {
        fontSize: number;
        fontFamily: string;
        fontId: string;
        fontWeight: number;
    };

    messageStyle: {
        fontSize: number;
        fontFamily: string;
        fontId: string;
        fontWeight: number;
        fontColor: string;
    };

    imageHeight: number;

    emoteTypeImageHeight: number;

    enableEmote: {
        "7TV": boolean;
    };

    ignoreCommands: {
        Twitch: boolean;
        Kick: boolean;
        YouTube: boolean;
    };

    ignoreUsers: {
        Twitch: string[];
        Kick: string[];
        YouTube: string[];
    };

    enableChats: {
        Twitch: boolean;
        Kick: boolean;
        YouTube: boolean;
    };

    messageTimeout: number;

    /** Mostrar los mensajes de los demás canales en un chat compartido de Twitch, con el logo de cada canal. */
    showSharedChat: boolean;

    /** Avisos del chat (suscripciones, canjes, KICKs...) que se muestran, con y sin mensaje. */
    events: ChatEventSettings;

    /** Diseño propio con HTML, CSS y JavaScript (/custom/…). */
    custom: CustomOverlaySettings;
}

export const DEFAULT_CHAT_OVERLAY_SETTINGS: ChatOverlaySettings = {
    broadcasterBubbleColor: "#1475E1",
    broadcasterBadgeHeight: 18,
    broadcasterBubbleOpacity: 1,
    broadcasterBubblePosition: "left",

    viewerBubbleColor: "#f1f1f1",
    viewerBadgeHeight: 18,
    viewerBubbleOpacity: 1,
    viewerBubblePosition: "left",

    messageBubbleColor: "#202020",
    messageBubbleOpacity: 1,
    messageBubblePosition: "left",

    authorStyle: {
        fontSize: 16,
        fontFamily: "Inter",
        fontId: "inter",
        fontWeight: 700
    },

    messageStyle: {
        fontSize: 15,
        fontFamily: "Inter",
        fontId: "inter",
        fontWeight: 400,
        fontColor: "#FFFFFF"
    },

    imageHeight: 28,

    emoteTypeImageHeight: 80,

    enableEmote: {
        "7TV": true
    },

    ignoreCommands: {
        Twitch: false,
        Kick: false,
        YouTube: false
    },

    ignoreUsers: {
        Twitch: [],
        Kick: [],
        YouTube: []
    },

    enableChats: {
        Twitch: true,
        Kick: true,
        YouTube: true
    },

    messageTimeout: 0,

    showSharedChat: true,

    events: DEFAULT_CHAT_EVENT_SETTINGS,

    custom: DEFAULT_CUSTOM_OVERLAY_SETTINGS
};
