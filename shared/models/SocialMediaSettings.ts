// shared/models/SocialMediaSettings.ts

import type { CustomOverlaySettings } from "./CustomOverlaySettings";
import { DEFAULT_CUSTOM_OVERLAY_SETTINGS } from "./CustomOverlaySettings";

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

export interface SocialMediaItem {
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
    useDefaultColor: boolean;
}

export interface SocialMediaSettings {
    visible: boolean;

    waitTime: number;
    viewTime: number;

    list: SocialMediaItem[];

    iconStyle: SocialMediaIconStyle;
    titleStyle: SocialMediaStyle;
    subtitleStyle: SocialMediaStyle;

    width: number;

    backgroundColor: string;

    custom: CustomOverlaySettings;
}

export const DEFAULT_SOCIAL_MEDIA_SETTINGS: SocialMediaSettings = {
    visible: true,

    waitTime: 5,
    viewTime: 10,

    list: [],

    iconStyle: {
        visible: true,

        size: 64,
        color: "#FFFFFF",
        useDefaultColor: true
    },

    titleStyle: {
        visible: true,

        fontId: "",
        fontFamily: "Arial",
        fontSize: 30,
        fontWeight: 700,
        color: "#FFFFFF",

        align: "center"
    },

    subtitleStyle: {
        visible: true,

        fontId: "",
        fontFamily: "Arial",
        fontSize: 28,
        fontWeight: 400,
        color: "#FFFFFF",

        align: "center"
    },

    width: 500,

    backgroundColor: "#000000",

    custom: DEFAULT_CUSTOM_OVERLAY_SETTINGS
};
