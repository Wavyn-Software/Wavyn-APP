// shared/models/MultiChatSettings.ts

export interface MultiChatSettings {
    enableChats: {
        Twitch: boolean;
        Kick: boolean;
        YouTube: boolean;
    };
}

export const DEFAULT_MULTI_CHAT_OVERLAY_SETTINGS: MultiChatSettings = {
    enableChats: {
        Twitch: true,
        Kick: true,
        YouTube: true
    }
};
