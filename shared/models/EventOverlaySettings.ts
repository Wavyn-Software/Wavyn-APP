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

    title: string;

    subtitle: string;

    date: string;

    time: string;

    titleStyle: Omit<EventTextStyle, "visible">;

    subtitleStyle: EventTextStyle;

    dateStyle: EventTextStyle;

    timeStyle: EventTextStyle;

    countdownStyle: EventTextStyle;
}

export const DEFAULT_EVENT_OVERLAY_SETTINGS: EventOverlaySettings = {
    visible: true,

    image: "",

    title: "Próximo evento",

    subtitle: "El evento comenzará próximamente",

    date: "",

    time: "",

    titleStyle: {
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
