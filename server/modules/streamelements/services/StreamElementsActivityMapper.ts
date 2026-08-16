// server/modules/streamelements/services/StreamElementsActivityMapper.ts

import type { AlertEvent } from "@/shared/models/AlertEvent";
import type { StreamElementsActivity } from "@/shared/models/StreamElementsActivity";
import type { Platform } from "@/shared/platform/Platform";

class StreamElementsActivityMapper {
    map(platform: Platform, activity: StreamElementsActivity): AlertEvent | null {
        switch (activity.type) {
            case "follow":
                return {
                    type: "follow",
                    provider: activity.provider,
                    platform,
                    payload: {
                        user: String(activity.data.username ?? "")
                    }
                };

            case "subscriber":
                return {
                    type: "subscribe",
                    provider: activity.provider,
                    platform,
                    payload: {
                        user: String(activity.data.username ?? ""),
                        tier: String(activity.data.tier ?? "1000")
                    }
                };

            case "cheer":
                return {
                    type: "cheer",
                    provider: activity.provider,
                    platform,
                    payload: {
                        user: String(activity.data.username ?? ""),
                        bits: Number(activity.data.amount ?? 0)
                    }
                };

            case "raid":
                return {
                    type: "raid",
                    provider: activity.provider,
                    platform,
                    payload: {
                        user: String(activity.data.username ?? ""),
                        viewers: Number(activity.data.amount ?? 0)
                    }
                };

            case "tip":
                return {
                    type: "donation",
                    provider: activity.provider,
                    platform,
                    payload: {
                        user: String(activity.data.username ?? ""),
                        amount: Number(activity.data.amount ?? 0),
                        currency: String(activity.data.currency ?? "€")
                    }
                };

            default:
                return null;
        }
    }
}

export default new StreamElementsActivityMapper();
