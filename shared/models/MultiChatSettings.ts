// shared/models/MultiChatSettings.ts

export interface MultiChatSettings {
    enableChats: {
        Twitch: boolean;
        Kick: boolean;
        YouTube: boolean;
    };
    /** Tipografía y tamaño del texto de los mensajes (autor y mensaje). */
    textStyle: {
        fontId: string;
        fontFamily: string;
        fontSize: number;
    };
}

export const DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS: MultiChatSettings = {
    enableChats: {
        Twitch: true,
        Kick: true,
        YouTube: true
    },
    textStyle: {
        fontId: "inter",
        fontFamily: "Inter",
        fontSize: 15
    }
};
