// src/services/StreamInfoService.ts

import { apiRequest } from "@wavyn/core/lib/api";
import { Platform } from "@wavyn/core/shared/Platform";
import type { StreamInfoChanges, StreamInfoPlatform, StreamInfoState } from "@wavyn/core/shared/StreamInfo";

import { t } from "@wavyn/core/i18n";
import type { PlatformStreamInfo, StreamInfo, StreamInfoResults } from "@/shared/models/StreamInfo";

const PLATFORMS: StreamInfoPlatform[] = [Platform.Twitch, Platform.Kick, Platform.YouTube];

/** El título más largo de cada una (Kick no lo dice). */
const MAX_TITLE: Partial<Record<StreamInfoPlatform, number>> = {
    [Platform.Twitch]: 140,
    [Platform.YouTube]: 100
};

/** Por qué no se puede cambiar desde Wavyn (y se abre su página), o null si se puede. */
function blockedReason(platform: StreamInfoPlatform, info: PlatformStreamInfo): string | null {
    if (info.needsReconnect) return t("app.streamInfoService.theAccountIsMissingPermissionsTo");
    if (info.error) return info.error;
    if (platform === Platform.YouTube && !info.live) return t("app.streamInfoService.thereIsNoStreamLiveOr");

    return null;
}

/** La información del directo de las cuentas conectadas en Wavyn. */
export async function loadStreamInfo(): Promise<Partial<Record<StreamInfoPlatform, StreamInfoState>>> {
    const result = await apiRequest<StreamInfo>("/api/stream-info");

    return Object.fromEntries(
        PLATFORMS.filter(platform => result[platform]?.connected).map(platform => {
            const info = result[platform];
            const state: StreamInfoState = {
                info: {
                    title: info.title ?? "",
                    category: info.category ?? null,
                    blocked: blockedReason(platform, info),
                    needsReconnect: info.needsReconnect,
                    maxTitle: MAX_TITLE[platform],
                    link: info.link
                }
            };

            return [platform, state];
        })
    );
}

/** Cambia el título o la categoría del directo en una plataforma. */
export async function saveStreamInfo(platform: StreamInfoPlatform, { title, categoryId }: StreamInfoChanges) {
    const { results } = await apiRequest<StreamInfoResults>("/api/stream-info", {
        method: "PUT",
        body: {
            title,
            platforms: title === undefined ? [] : [platform],
            categories: categoryId === undefined ? {} : { [platform]: categoryId }
        },
        fallbackError: t("streamInfoSection.couldntUpdateTheStream")
    });
    const result = results[platform];

    if (result !== true) throw new Error(result?.error ?? t("streamInfoSection.couldntUpdateTheStream"));
}
