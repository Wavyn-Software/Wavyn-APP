// shared/models/AlertVisualSettings.ts

import type { HorizontalAlignment } from "@wavyn/core/shared/Alignment";

export interface AlertTextStyle {
    visible: boolean;

    fontId: string;

    fontFamily: string;

    fontSize: number;

    fontWeight: number;

    color: string;

    align: HorizontalAlignment;
}

export interface AlertImageStyle {
    visible: boolean;

    align: HorizontalAlignment;

    maxWidth: number;

    maxHeight: number;
}

export interface AlertVisualSettings {
    maxWidth: number;

    maxHeight: number;

    backgroundColor: string;

    imageStyle: AlertImageStyle;

    titleStyle: AlertTextStyle;

    subtitleStyle: AlertTextStyle;

    messageStyle: AlertTextStyle;
}

export const DEFAULT_ALERT_TEXT_STYLE: AlertTextStyle = {
    visible: true,

    fontId: "",

    fontFamily: "Arial",

    fontSize: 28,

    fontWeight: 400,

    color: "#ffffff",

    align: "center"
};

export const DEFAULT_ALERT_VISUAL_SETTINGS: AlertVisualSettings = {
    maxWidth: 700,

    maxHeight: 500,

    backgroundColor: "#000000",

    imageStyle: {
        visible: true,

        align: "center",

        maxWidth: 300,

        maxHeight: 200
    },

    titleStyle: {
        ...DEFAULT_ALERT_TEXT_STYLE,

        fontSize: 30,

        fontWeight: 700
    },

    subtitleStyle: {
        ...DEFAULT_ALERT_TEXT_STYLE
    },

    messageStyle: {
        ...DEFAULT_ALERT_TEXT_STYLE
    }
};

export function parseAlertVisualSettings(value?: string | null): AlertVisualSettings {
    if (!value) {
        return DEFAULT_ALERT_VISUAL_SETTINGS;
    }

    try {
        const parsed = JSON.parse(value) as Partial<AlertVisualSettings>;

        return {
            ...DEFAULT_ALERT_VISUAL_SETTINGS,
            ...parsed,

            imageStyle: {
                ...DEFAULT_ALERT_VISUAL_SETTINGS.imageStyle,
                ...parsed.imageStyle
            },

            titleStyle: {
                ...DEFAULT_ALERT_VISUAL_SETTINGS.titleStyle,
                ...parsed.titleStyle
            },

            subtitleStyle: {
                ...DEFAULT_ALERT_VISUAL_SETTINGS.subtitleStyle,
                ...parsed.subtitleStyle
            },

            messageStyle: {
                ...DEFAULT_ALERT_VISUAL_SETTINGS.messageStyle,
                ...parsed.messageStyle
            }
        };
    } catch {
        return DEFAULT_ALERT_VISUAL_SETTINGS;
    }
}

export function serializeAlertVisualSettings(settings: AlertVisualSettings): string {
    return JSON.stringify(settings);
}
