// server/modules/alerts/resolvers/ResolverRegistry.ts

import StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";

import GenericResolver from "./GenericResolver";
import { getSubscriptionSummary } from "./subscriptionUtils";

class ResolverRegistry {
    private readonly resolvers = [
        new GenericResolver(StreamElementsEventType.Follow),
        new GenericResolver(StreamElementsEventType.Subscribe, payload => {
            const subscription = payload as Record<string, unknown>;
            const summary = getSubscriptionSummary({
                user: String(subscription.user ?? ""),
                tier: String(subscription.tier ?? ""),
                months: Number(subscription.months ?? 1)
            });

            return {
                tier: summary.tierLabel,
                months: subscription.months ?? 1
            };
        }),
        new GenericResolver(StreamElementsEventType.SubscribeGifted),
        new GenericResolver(StreamElementsEventType.Raid),
        new GenericResolver(StreamElementsEventType.Tip),
        new GenericResolver(StreamElementsEventType.Cheer),
        new GenericResolver(StreamElementsEventType.SubscribePrime),
        new GenericResolver(StreamElementsEventType.Redemption),
        new GenericResolver(StreamElementsEventType.Kicks)
    ];

    get(type: string) {
        return this.resolvers.find(r => r.type === type);
    }
}

export default new ResolverRegistry();
