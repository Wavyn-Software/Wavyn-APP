export interface AlertVisualSettings {
    positionX: number;
    positionY: number;
    scale: number;
    fontSize: number;
}

export function parseAlertVisualSettings(value: string | null): AlertVisualSettings {
    if (!value) {
        return {
            positionX: 24,
            positionY: 24,
            scale: 1,
            fontSize: 28
        };
    }

    try {
        const parsed = JSON.parse(value) as Partial<AlertVisualSettings>;

        return {
            positionX: parsed.positionX ?? 24,
            positionY: parsed.positionY ?? 24,
            scale: parsed.scale ?? 1,
            fontSize: parsed.fontSize ?? 28
        };
    } catch {
        return {
            positionX: 24,
            positionY: 24,
            scale: 1,
            fontSize: 28
        };
    }
}

export function serializeAlertVisualSettings(settings: AlertVisualSettings) {
    return JSON.stringify(settings);
}
