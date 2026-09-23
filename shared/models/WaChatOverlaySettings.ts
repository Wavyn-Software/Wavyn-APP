// shared/models/WaChatOverlaySettings.ts

export interface WaChatOverlaySettings {
    bubbleOpacity: number;

    broadcasterBubbleColor: string;
    broadcasterBadgeHeight: number;

    bubbleColor: string;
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
}

export const DEFAULT_WACHAT_OVERLAY_SETTINGS: WaChatOverlaySettings = {
    bubbleOpacity: 1,

    broadcasterBubbleColor: "#1475E1",
    broadcasterBadgeHeight: 18,

    bubbleColor: "#202020",
    badgeHeight: 18,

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
        "7TV": false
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

    messageTimeout: 0
};
