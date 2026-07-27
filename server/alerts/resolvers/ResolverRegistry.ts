// server/alerts/resolvers/ResolverRegistry.ts

import CheerDefinition from "@/shared/alerts/Cheer";
import DonationDefinition from "@/shared/alerts/Donation";
import FollowDefinition from "@/shared/alerts/Follow";
import GiftedSubscriptionDefinition from "@/shared/alerts/GiftedSubscription";
import PrimeSubscriptionDefinition from "@/shared/alerts/PrimeSubscription";
import RaidDefinition from "@/shared/alerts/Raid";
import SubscribeDefinition from "@/shared/alerts/Subscribe";
import GenericResolver from "./GenericResolver";
import { getSubscriptionSummary } from "./subscriptionUtils";

class ResolverRegistry {
    private readonly resolvers = [
        new GenericResolver("follow", FollowDefinition),
        new GenericResolver("subscribe", SubscribeDefinition, payload => {
            const subscription = payload as Record<string, unknown>;
            const summary = getSubscriptionSummary({
                user: String(subscription.user ?? ""),
                tier: String(subscription.tier ?? "1"),
                months: Number(subscription.months ?? 1)
            });

            return {
                tier: summary.tierLabel,
                months: subscription.months ?? 1
            };
        }),
        new GenericResolver("subscribe-gifted", GiftedSubscriptionDefinition),
        new GenericResolver("raid", RaidDefinition),
        new GenericResolver("donation", DonationDefinition),
        new GenericResolver("cheer", CheerDefinition),
        new GenericResolver("subscribe-prime", PrimeSubscriptionDefinition)
    ];

    get(type: string) {
        return this.resolvers.find(r => r.type === type);
    }
}

export default new ResolverRegistry();
