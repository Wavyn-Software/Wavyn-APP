// src/components/Alerts/resolveAlertAssetUrl.ts

export function resolveAlertAssetUrl(value: string | null | undefined, type: "audio" | "image" | "video") {
    if (!value) {
        return null;
    }

    const normalized = value.trim();

    if (!normalized) {
        return null;
    }

    if (normalized.startsWith("http://") || normalized.startsWith("https://") || normalized.startsWith("data:")) {
        return normalized;
    }

    return `/api/assets/${type}/${encodeURIComponent(normalized)}`;
}
