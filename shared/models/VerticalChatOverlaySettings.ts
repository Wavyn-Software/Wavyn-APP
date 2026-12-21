import { type ChatEventSettings, DEFAULT_CHAT_EVENT_SETTINGS } from "@/shared/models/ChatEventSettings";
import { type CustomOverlaySettings, DEFAULT_CUSTOM_OVERLAY_SETTINGS } from "@/shared/models/CustomOverlaySettings";

export interface VerticalChatOverlaySettings {
    authorContrastColor: string;
    badgeHeight: number;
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

    /** Plataformas cuyos mensajes se muestran. */
    enableChats: {
        Twitch: boolean;
        Kick: boolean;
        YouTube: boolean;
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

    enableEmote: {
        "7TV": boolean;
    };

    /** Segundos que se muestra cada mensaje (0 = sin límite). */
    messageTimeout: number;

    /** Mostrar los mensajes de los demás canales en un chat compartido de Twitch, con el logo de cada canal. */
    showSharedChat: boolean;

    /** Avisos del chat (suscripciones, canjes, KICKs...) que se muestran, con y sin mensaje. */
    events: ChatEventSettings;

    /** Diseño propio con HTML, CSS y JavaScript (/custom/…). */
    custom: CustomOverlaySettings;
}

export const DEFAULT_VERTICAL_CHAT_OVERLAY_SETTINGS: VerticalChatOverlaySettings = {
    authorContrastColor: "#000000",
    badgeHeight: 20,
    authorStyle: { fontSize: 16, fontFamily: "Inter", fontId: "inter", fontWeight: 700 },
    messageStyle: { fontSize: 15, fontFamily: "Inter", fontId: "inter", fontWeight: 400, fontColor: "#FFFFFF" },
    enableChats: { Twitch: true, Kick: true, YouTube: true },
    ignoreCommands: { Twitch: false, Kick: false, YouTube: false },
    ignoreUsers: { Twitch: [], Kick: [], YouTube: [] },
    enableEmote: { "7TV": true },
    messageTimeout: 0,

    showSharedChat: true,

    events: DEFAULT_CHAT_EVENT_SETTINGS,

    custom: DEFAULT_CUSTOM_OVERLAY_SETTINGS
};
