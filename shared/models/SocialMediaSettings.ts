// shared/models/SocialMediaSettings.ts

export type AlignmentBottons = "left" | "center" | "right";

export type SocialMediaIcons =
    | "twitch"
    | "kick"
    | "youtube"
    | "facebook"
    | "x"
    | "instagram"
    | "discord"
    | "tiktok"
    | "snapchat"
    | "github"
    | "reddit"
    | "pinterest"
    | "whatsapp"
    | "telegram"
    | "spotify"
    | "soundcloud";

interface SocialMediaItem {
    icon: SocialMediaIcons;
    title: string;
    subtitle: string;
}

export interface SocialMediaStyle {
    visible: boolean;

    fontId: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    color: string;

    align: AlignmentBottons;
}

export interface SocialMediaIconStyle {
    visible: boolean;

    size: number;
    color: string;
}

export interface SocialMediaSettings {
    visible: boolean;

    waitTime: number;
    viewTime: number;

    list: SocialMediaItem[];

    iconStyle: SocialMediaIconStyle;
    titleStyle: SocialMediaStyle;
    subtitleStyle: SocialMediaStyle;

    backgroundColor: string;
    backgroundOpacity: number;
}

export const DEFAULT_SOCIAL_MEDIA_SETTINGS: SocialMediaSettings = {
    visible: true,

    waitTime: 5,
    viewTime: 10,

    list: [],

    iconStyle: {
        visible: true,

        size: 24,
        color: "#FFFFFF"
    },

    titleStyle: {
        visible: true,

        fontId: "default",
        fontFamily: "Arial",
        fontSize: 16,
        fontWeight: 400,
        color: "#FFFFFF",

        align: "center"
    },

    subtitleStyle: {
        visible: true,

        fontId: "default",
        fontFamily: "Arial",
        fontSize: 14,
        fontWeight: 400,
        color: "#FFFFFF",

        align: "center"
    },

    backgroundColor: "#000000",
    backgroundOpacity: 0.5
};
