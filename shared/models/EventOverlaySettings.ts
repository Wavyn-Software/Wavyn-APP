// shared/models/EventOverlaySettings.ts

export interface EventTextStyle {
    visible: boolean;

    fontId: string;

    fontFamily: string;

    fontSize: number;

    fontWeight: number;

    color: string;
}

export interface EventOverlaySettings {
    visible: boolean;

    image: string;

    imageVisible: boolean;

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
}

export const DEFAULT_EVENT_OVERLAY_SETTINGS: EventOverlaySettings = {
    visible: true,

    image: "",

    imageVisible: true,

    title: "Próximo evento",

    subtitle: "El evento comenzará próximamente",

    date: "",

    time: "",

    dateFormat: "{dd}/{mm}/{aaaa}",

    titleStyle: {
        visible: true,
        fontId: "",
        fontFamily: "Arial",
        fontSize: 48,
        fontWeight: 700,
        color: "#ffffff"
    },

    subtitleStyle: {
        visible: true,
        fontId: "",
        fontFamily: "Arial",
        fontSize: 24,
        fontWeight: 400,
        color: "#ffffff"
    },

    dateStyle: {
        visible: true,
        fontId: "",
        fontFamily: "Arial",
        fontSize: 20,
        fontWeight: 400,
        color: "#ffffff"
    },

    timeStyle: {
        visible: true,
        fontId: "",
        fontFamily: "Arial",
        fontSize: 28,
        fontWeight: 600,
        color: "#ffffff"
    },

    countdownStyle: {
        visible: true,
        fontId: "",
        fontFamily: "Arial",
        fontSize: 48,
        fontWeight: 700,
        color: "#ffffff"
    }
};
