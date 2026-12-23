// shared/models/SocialMediaSettings.ts

import type { CustomOverlaySettings } from "./CustomOverlaySettings";
import { DEFAULT_CUSTOM_OVERLAY_SETTINGS } from "./CustomOverlaySettings";

import type { HorizontalAlignment } from "@wavyn/core/shared/Alignment";

/**
 * Iconos disponibles para las redes sociales (marcas de simple-icons).
 */
export const SOCIAL_MEDIA_ICONS = [
    // Streaming
    "twitch",
    "kick",
    "youtube",
    "rumble",
    // Redes sociales
    "instagram",
    "tiktok",
    "x",
    "bluesky",
    "threads",
    "facebook",
    "mastodon",
    "snapchat",
    "reddit",
    "tumblr",
    "pinterest",
    "vk",
    // Mensajería y comunidad
    "discord",
    "whatsapp",
    "telegram",
    "signal",
    "messenger",
    "line",
    // Apoyo y donaciones
    "patreon",
    "kofi",
    "paypal",
    "buymeacoffee",
    "streamlabs",
    // Enlaces
    "linktree",
    "carrd",
    // Música
    "spotify",
    "applemusic",
    "youtubemusic",
    "soundcloud",
    "bandcamp",
    // Videojuegos
    "steam",
    "playstation",
    "epicgames",
    // Otros
    "github",
    "vimeo"
] as const;

export type SocialMediaIcons = (typeof SOCIAL_MEDIA_ICONS)[number];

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

    align: HorizontalAlignment;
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
