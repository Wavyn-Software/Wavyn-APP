// shared/models/PollsOverlaySettings.ts

import { type CustomOverlaySettings, DEFAULT_CUSTOM_OVERLAY_SETTINGS } from "@/shared/models/CustomOverlaySettings";

/** Las opciones en el orden en que se crearon o la más votada primero (y se reordenan, con animación, al cambiar). */
export type PollsOrder = "original" | "ranking";

/** Tipografía de un texto de los overlays de encuestas y predicciones. */
export interface PollsTextStyle {
    fontId: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    color: string;
}

/**
 * Los overlays de la encuesta (src/routes/(overlay)/polls) y de la predicción (src/routes/(overlay)/predictions) de
 * Twitch: cada uno con sus ajustes, con la misma forma.
 */
export interface PollsOverlaySettings {
    visible: boolean;

    /** Oculta los votos (encuesta) o lo apostado (predicción) hasta que termina o se cierran las apuestas. */
    hideResults: boolean;
    /** Orden de las opciones (con más de dos). */
    order: PollsOrder;

    /** Ancho de la tarjeta, en píxeles. */
    width: number;
    /**
     * Segundos que se queda el resultado: al terminar la encuesta, al cerrarse las apuestas y al resolverse la
     * predicción. Con 0 se oculta al momento.
     */
    resultSeconds: number;

    backgroundColor: string;
    /** 0-1. */
    backgroundOpacity: number;
    /** Color de las barras y del efecto al terminar (en la predicción, las barras con el color de cada resultado). */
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

    hideResults: false,
    order: "original",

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

export const DEFAULT_PREDICTIONS_OVERLAY_SETTINGS: PollsOverlaySettings = {
    ...DEFAULT_POLLS_OVERLAY_SETTINGS,
    accentColor: "#387AFF"
};
