// server/modules/streamelements/services/StreamElementsActivityMapper.ts

import StreamElementsEventType from "@/server/modules/streamelements/StreamElementsEventType";
import type { AlertEvent } from "@/shared/models/AlertEvent";
import type { StreamElementsActivity } from "@/shared/models/StreamElementsActivity";
import type { Platform } from "@/shared/platform/Platform";

class StreamElementsActivityMapper {
    map(platform: Platform, activity: StreamElementsActivity): AlertEvent | null {
        const provider = activity.isMock ? "StreamElementsTest" : "StreamElements";

        const activityKey = `${platform}.${activity.type}` as const;

        // console.log(`[StreamElementsActivityMapper] Mapeando evento de StreamElements: ${JSON.stringify(activity, null, 4)}`);

        switch (activityKey) {
            case "twitch.follow":
            case "kick.follow":
            case "youtube.subscriber":
                return {
                    type: StreamElementsEventType.Follow,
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

            case "twitch.subscriber":
            case "kick.subscriber":
            case "youtube.sponsor":
                return {
                    type:
                        activity.data.tier === "prime"
                            ? StreamElementsEventType.SubscribePrime
                            : StreamElementsEventType.Subscribe,
                    provider,
                    platform,
                    payload: {
                        user: {
                            username: String(activity.data.username ?? ""),
                            displayName: String(activity.data.displayName ?? ""),
                            avatar: String(activity.data.avatar ?? "")
                        },
                        tier: String(activity.data.tier ?? "").replace("000", ""),
                        months: Number(activity.data.amount ?? 1),
                        message: String(activity.data.message ?? "")
                    }
                };

            case "twitch.cheer":
                return {
                    type: StreamElementsEventType.Cheer,
                    provider,
                    platform,
                    payload: {
                        user: {
                            username: String(activity.data.username ?? ""),
                            displayName: String(activity.data.displayName ?? ""),
                            avatar: String(activity.data.avatar ?? "")
                        },
                        bits: Number(activity.data.amount ?? 0),
                        message: String(activity.data.message ?? "")
                    }
                };

            case "twitch.raid":
                return {
                    type: StreamElementsEventType.Raid,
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

            case "twitch.tip":
            case "kick.tip":
            case "youtube.tip":
            case "youtube.superchat":
                return {
                    type: StreamElementsEventType.Tip,
                    provider,
                    platform,
                    payload: {
                        user: {
                            username: String(activity.data.username ?? ""),
                            displayName: String(activity.data.displayName ?? ""),
                            avatar: String(activity.data.avatar ?? "")
                        },
                        amount: Number(activity.data.amount ?? 0),
                        currency: String(activity.data.currency ?? "€"),
                        message: String(activity.data.message ?? "")
                    }
                };

            case "twitch.communityGiftPurchase":
            case "kick.communityGiftPurchase":
            case "youtube.communityGiftPurchase":
                return {
                    type: StreamElementsEventType.SubscribeGifted,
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
