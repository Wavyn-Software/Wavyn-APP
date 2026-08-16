// server/alerts/resolvers/ResolverRegistry.ts

import CheerDefinition from "@/shared/alerts/platform/twitch/Cheer";
import DonationDefinition from "@/shared/alerts/platform/twitch/Donation";
import FollowDefinition from "@/shared/alerts/platform/twitch/Follow";
import RaidDefinition from "@/shared/alerts/platform/twitch/Raid";
import SubscribeDefinition from "@/shared/alerts/platform/twitch/Subscribe";
import GiftedSubscriptionDefinition from "@/shared/alerts/platform/twitch/SubscribeGifted";
import PrimeSubscriptionDefinition from "@/shared/alerts/platform/twitch/SubscribePrime";
import GenericResolver from "./GenericResolver";
import { getSubscriptionSummary } from "./subscriptionUtils";

class ResolverRegistry {
    private readonly resolvers = [
        new GenericResolver("follow", FollowDefinition),
        new GenericResolver("subscribe", SubscribeDefinition, payload => {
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
