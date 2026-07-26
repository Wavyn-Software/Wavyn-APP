// shared/alerts/alertVisualSettings.ts

export interface AlertVisualSettings {
    maxWidth: number;

    maxHeight: number;

    fontSize: number;

    textColor: string;

    backgroundColor: string;

    alignment: "left" | "center" | "right";

    fontId: string;

    fontFamily: string;
}

const DEFAULT_ALERT_VISUAL_SETTINGS: AlertVisualSettings = {
    maxWidth: 700,

    maxHeight: 400,

    fontSize: 28,

    textColor: "#ffffff",

    backgroundColor: "rgba(0,0,0,0.8)",

    alignment: "left",

    fontId: "",

    fontFamily: "Arial"
};

export function parseAlertVisualSettings(value: string | null): AlertVisualSettings {
    if (!value) {
        return {
            ...DEFAULT_ALERT_VISUAL_SETTINGS
        };
    }

    try {
        const parsed = JSON.parse(value) as Partial<AlertVisualSettings>;

        return {
            maxWidth: parsed.maxWidth ?? DEFAULT_ALERT_VISUAL_SETTINGS.maxWidth,

            maxHeight: parsed.maxHeight ?? DEFAULT_ALERT_VISUAL_SETTINGS.maxHeight,

            fontSize: parsed.fontSize ?? DEFAULT_ALERT_VISUAL_SETTINGS.fontSize,

            textColor: parsed.textColor ?? DEFAULT_ALERT_VISUAL_SETTINGS.textColor,

            backgroundColor: parsed.backgroundColor ?? DEFAULT_ALERT_VISUAL_SETTINGS.backgroundColor,

            alignment: parsed.alignment ?? DEFAULT_ALERT_VISUAL_SETTINGS.alignment,

            fontId: parsed.fontId ?? DEFAULT_ALERT_VISUAL_SETTINGS.fontId,

            fontFamily: parsed.fontFamily ?? DEFAULT_ALERT_VISUAL_SETTINGS.fontFamily
        };
    } catch {
        return {
            ...DEFAULT_ALERT_VISUAL_SETTINGS
        };
    }
}

export function serializeAlertVisualSettings(settings: AlertVisualSettings) {
    return JSON.stringify(settings);
}
