// src/components/Alerts/resolveAlertAssetUrl.ts
export function resolveAlertAssetUrl(value: string | null, type: "audio" | "image" | "video") {
    if (!value) return null;

    if (value.startsWith("http://") || value.startsWith("https://") || value.startsWith("data:")) {
        return value;
    }

    return `/api/assets/${type}/${encodeURIComponent(value)}`;
}
