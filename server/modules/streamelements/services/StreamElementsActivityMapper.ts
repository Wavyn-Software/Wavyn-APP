// server/modules/streamelements/services/StreamElementsActivityMapper.ts

import type { AlertEvent } from "@/shared/models/AlertEvent";
import type { StreamElementsActivity } from "@/shared/models/StreamElementsActivity";
import type { Platform } from "@/shared/platform/Platform";

class StreamElementsActivityMapper {
    map(platform: Platform, activity: StreamElementsActivity): AlertEvent | null {
        const provider = activity.isMock ? "StreamElementsTest" : "StreamElements";

        switch (activity.type) {
            case "follow":
                return {
                    type: "follow",
                    provider,
                    platform,
                    payload: {
                        user: {
                            username: String(activity.data.username ?? ""),
                            displayName: String(activity.data.displayName ?? ""),
                            avatar: String(activity.data.avatar ?? "")
                        }
                    }
                };

            case "subscriber":
                return {
                    type: "subscribe",
                    provider,
                    platform,
                    payload: {
                        user: {
                            username: String(activity.data.username ?? ""),
                            displayName: String(activity.data.displayName ?? ""),
                            avatar: String(activity.data.avatar ?? "")
                        },
                        tier: String(activity.data.tier ?? "1000").replace("000", ""),
                        months: Number(activity.data.amount ?? 1)
                    }
                };

            case "cheer":
                return {
                    type: "cheer",
                    provider,
                    platform,
                    payload: {
                        user: {
                            username: String(activity.data.username ?? ""),
                            displayName: String(activity.data.displayName ?? ""),
                            avatar: String(activity.data.avatar ?? "")
                        },
                        bits: Number(activity.data.amount ?? 0)
                    }
                };

            case "raid":
                return {
                    type: "raid",
                    provider,
                    platform,
                    payload: {
                        user: {
                            username: String(activity.data.username ?? ""),
                            displayName: String(activity.data.displayName ?? ""),
                            avatar: String(activity.data.avatar ?? "")
                        },
                        viewers: Number(activity.data.amount ?? 0)
                    }
                };

            case "tip":
                return {
                    type: "donation",
                    provider,
                    platform,
                    payload: {
                        user: {
                            username: String(activity.data.username ?? ""),
                            displayName: String(activity.data.displayName ?? ""),
                            avatar: String(activity.data.avatar ?? "")
                        },
                        amount: Number(activity.data.amount ?? 0),
                        currency: String(activity.data.currency ?? "€")
                    }
                };

            case "communityGiftPurchase":
                return {
                    type: "subscribeGifted",
                    provider,
                    platform,
                    payload: {
                        user: {
                            username: String(activity.data.username ?? ""),
                            displayName: String(activity.data.displayName ?? ""),
                            avatar: String(activity.data.avatar ?? "")
                        },
                        count: Number(activity.data.amount ?? 0)
                    }
                };

            default:
                return null;
        }
    }
}

export default new StreamElementsActivityMapper();
