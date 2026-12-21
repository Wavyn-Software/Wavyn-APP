// shared/models/WaChatOverlaySettings.ts

import { type ChatEventSettings, DEFAULT_CHAT_EVENT_SETTINGS } from "@/shared/models/ChatEventSettings";
import { type CustomOverlaySettings, DEFAULT_CUSTOM_OVERLAY_SETTINGS } from "@/shared/models/CustomOverlaySettings";

export interface WaChatOverlaySettings {
    broadcasterBubbleOpacity: number;
    broadcasterBubbleColor: string;
    broadcasterBadgeHeight: number;

    viewerBubbleOpacity: number;
    viewerBubbleColor: string;
    viewerBadgeHeight: number;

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

export const DEFAULT_WACHAT_OVERLAY_SETTINGS: WaChatOverlaySettings = {
    broadcasterBubbleOpacity: 1,
    broadcasterBubbleColor: "#1475E1",
    broadcasterBadgeHeight: 18,

    viewerBubbleOpacity: 1,
    viewerBubbleColor: "#202020",
    viewerBadgeHeight: 18,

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
