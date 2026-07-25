export interface AlertVisualSettings {
    positionX: number;
    positionY: number;
    scale: number;
    fontSize: number;
    textColor: string;
    backgroundColor: string;
    alignment: "left" | "center" | "right";
    fontFamily: string;
}

export function parseAlertVisualSettings(value: string | null): AlertVisualSettings {
    if (!value) {
        return {
            positionX: 24,
            positionY: 24,
            scale: 1,
            fontSize: 28,
            textColor: "#ffffff",
            backgroundColor: "rgba(0,0,0,0.8)",
            alignment: "left",
            fontFamily: "Arial"
        };
    }

    try {
        const parsed = JSON.parse(value) as Partial<AlertVisualSettings>;

        return {
            positionX: parsed.positionX ?? 24,
            positionY: parsed.positionY ?? 24,
            scale: parsed.scale ?? 1,
            fontSize: parsed.fontSize ?? 28,
            textColor: parsed.textColor ?? "#ffffff",
            backgroundColor: parsed.backgroundColor ?? "rgba(0,0,0,0.8)",
            alignment: parsed.alignment ?? "left",
            fontFamily: parsed.fontFamily ?? "Arial"
        };
    } catch {
        return {
            positionX: 24,
            positionY: 24,
            scale: 1,
            fontSize: 28,
            textColor: "#ffffff",
            backgroundColor: "rgba(0,0,0,0.8)",
            alignment: "left",
            fontFamily: "Arial"
        };
    }
}

export function serializeAlertVisualSettings(settings: AlertVisualSettings) {
    return JSON.stringify(settings);
}
