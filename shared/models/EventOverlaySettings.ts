// shared/models/EventOverlaySettings.ts

export type AlignmentBottons = "left" | "center" | "right";

export interface EventTextStyle {
    visible: boolean;

    fontId: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    color: string;

    align: AlignmentBottons;
}

export interface EventOverlaySettings {
    visible: boolean;

    image: string;
    imageUrl: string;
    imageVisible: boolean;
    imageAlign: AlignmentBottons;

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
}

export const DEFAULT_EVENT_OVERLAY_SETTINGS: EventOverlaySettings = {
    visible: true,

    image: "",

    imageUrl: "",

    imageVisible: true,

    imageAlign: "right",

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
        color: "#ffffff",
        align: "right"
    },

    subtitleStyle: {
        visible: true,
        fontId: "",
        fontFamily: "Arial",
        fontSize: 24,
        fontWeight: 400,
        color: "#ffffff",
        align: "right"
    },

    dateStyle: {
        visible: true,
        fontId: "",
        fontFamily: "Arial",
        fontSize: 20,
        fontWeight: 400,
        color: "#ffffff",
        align: "right"
    },

    timeStyle: {
        visible: true,
        fontId: "",
        fontFamily: "Arial",
        fontSize: 28,
        fontWeight: 600,
        color: "#ffffff",
        align: "right"
    },

    countdownStyle: {
        visible: true,
        fontId: "",
        fontFamily: "Arial",
        fontSize: 48,
        fontWeight: 700,
        color: "#ffffff",
        align: "right"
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
        align: "right"
    }
};
