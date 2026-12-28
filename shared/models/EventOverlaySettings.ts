// shared/models/EventOverlaySettings.ts

import { t } from "@wavyn/core/i18n";
import type { HorizontalAlignment } from "@wavyn/core/shared/Alignment";
import { type CustomOverlaySettings, DEFAULT_CUSTOM_OVERLAY_SETTINGS } from "@/shared/models/CustomOverlaySettings";

export interface EventTextStyle {
    visible: boolean;

    fontId: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    color: string;

    align: HorizontalAlignment;
}

export interface EventOverlaySettings {
    visible: boolean;

    image: string;
    imageUrl: string;
    imageVisible: boolean;
    imageAlign: HorizontalAlignment;

    title: string;
    subtitle: string;
    date: string;
    dateFormat: string;
    time: string;

    titleStyle: EventTextStyle;
    subtitleStyle: EventTextStyle;
    dateStyle: EventTextStyle;
    timeStyle: EventTextStyle;
    countdownStyle: EventTextStyle;
    countdownFinishedText?: string;

    hashtag: string;
    hashtagStyle: EventTextStyle;

    /** Diseño propio con HTML, CSS y JavaScript (/custom/…). */
    custom: CustomOverlaySettings;
}

export const DEFAULT_EVENT_OVERLAY_SETTINGS: EventOverlaySettings = {
    visible: true,

    image: "",

    imageUrl: "",

    imageVisible: true,

    imageAlign: "center",

    get title() {
        return t("app.event.defaultTitle");
    },

    get subtitle() {
        return t("app.event.defaultSubtitle");
    },

    date: "",

    time: "",

    dateFormat: "{dd}/{mm}/{aaaa}",

    titleStyle: {
        visible: true,
        fontId: "",
        fontFamily: "Arial",
        fontSize: 48,
        fontWeight: 700,
        color: "#ffffff",
        align: "center"
    },

    subtitleStyle: {
        visible: true,
        fontId: "",
        fontFamily: "Arial",
        fontSize: 24,
        fontWeight: 400,
        color: "#ffffff",
        align: "center"
    },

    dateStyle: {
        visible: true,
        fontId: "",
        fontFamily: "Arial",
        fontSize: 20,
        fontWeight: 400,
        color: "#ffffff",
        align: "center"
    },

    timeStyle: {
        visible: true,
        fontId: "",
        fontFamily: "Arial",
        fontSize: 28,
        fontWeight: 600,
        color: "#ffffff",
        align: "center"
    },

    countdownStyle: {
        visible: true,
        fontId: "",
        fontFamily: "Arial",
        fontSize: 48,
        fontWeight: 700,
        color: "#ffffff",
        align: "center"
    },

    countdownFinishedText: "",

    hashtag: "",

    hashtagStyle: {
        visible: true,
        fontId: "",
        fontFamily: "Arial",
        fontSize: 20,
        fontWeight: 400,
        color: "#ffffff",
        align: "center"
    },

    custom: DEFAULT_CUSTOM_OVERLAY_SETTINGS
};
