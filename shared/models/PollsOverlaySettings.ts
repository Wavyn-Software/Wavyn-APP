// shared/models/PollsOverlaySettings.ts

import { type CustomOverlaySettings, DEFAULT_CUSTOM_OVERLAY_SETTINGS } from "@/shared/models/CustomOverlaySettings";

/** Tipografía de un texto del overlay de encuestas. */
export interface PollsTextStyle {
    fontId: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    color: string;
}

/** El overlay de la encuesta y la predicción de Twitch en curso (src/routes/(overlay)/polls). */
export interface PollsOverlaySettings {
    visible: boolean;

    /** Mostrar la encuesta en curso. */
    showPoll: boolean;
    /** Mostrar la predicción en curso. */
    showPrediction: boolean;

    /** Ancho de cada tarjeta, en píxeles. */
    width: number;
    /** Segundos que se queda el resultado al terminar; con 0 se oculta al momento. */
    resultSeconds: number;

    backgroundColor: string;
    /** 0-1. */
    backgroundOpacity: number;
    /** Color de las barras de la encuesta (las de la predicción, el de cada resultado). */
    accentColor: string;

    /** La pregunta. */
    titleStyle: PollsTextStyle;
    /** Las opciones y sus porcentajes. */
    optionStyle: PollsTextStyle;

    /** Diseño propio con HTML, CSS y JavaScript (/custom/…). */
    custom: CustomOverlaySettings;
}

export const DEFAULT_POLLS_OVERLAY_SETTINGS: PollsOverlaySettings = {
    visible: true,

    showPoll: true,
    showPrediction: true,

    width: 440,
    resultSeconds: 15,

    backgroundColor: "#0E1623",
    backgroundOpacity: 0.9,
    accentColor: "#9146FF",

    titleStyle: {
        fontId: "",
        fontFamily: "Arial",
        fontSize: 22,
        fontWeight: 700,
        color: "#FFFFFF"
    },

    optionStyle: {
        fontId: "",
        fontFamily: "Arial",
        fontSize: 16,
        fontWeight: 600,
        color: "#FFFFFF"
    },

    custom: DEFAULT_CUSTOM_OVERLAY_SETTINGS
};
