import FollowResolver from "./FollowResolver";
import GenericResolver from "./GenericResolver";
import FollowDefinition from "@/shared/alerts/Follow";
import SubscribeDefinition from "@/shared/alerts/Subscribe";
import GiftedSubscriptionDefinition from "@/shared/alerts/GiftedSubscription";
import RaidDefinition from "@/shared/alerts/Raid";
import DonationDefinition from "@/shared/alerts/Donation";
import CheerDefinition from "@/shared/alerts/Cheer";
import { getSubscriptionSummary } from "./subscriptionUtils";

class ResolverRegistry {
    private readonly resolvers = [
        new FollowResolver(),
        new GenericResolver("subscribe", SubscribeDefinition, payload => {
            const subscription = payload as Record<string, unknown>;
            const summary = getSubscriptionSummary({
                user: String(subscription.user ?? ""),
                tier: String(subscription.tier ?? "1"),
                isPrime: subscription.isPrime === true,
                isGifted: subscription.isGifted === true,
                isResub: subscription.isResub === true,
                months: Number(subscription.months ?? 1)
            });

            return {
                tier: summary.tierLabel,
                isPrime: summary.tierLabel === "Prime" ? "sí" : "no",
                isGifted: subscription.isGifted === true ? "sí" : "no",
                isResub: subscription.isResub === true ? "sí" : "no",
                months: subscription.months ?? 1,
                mode: summary.modeLabel
            };
        }),
        new GenericResolver("subscribe-gifted", GiftedSubscriptionDefinition),
        new GenericResolver("raid", RaidDefinition),
        new GenericResolver("donation", DonationDefinition),
        new GenericResolver("cheer", CheerDefinition)
    ];

    get(type: string) {
        return this.resolvers.find(r => r.type === type);
    }
}

export default new ResolverRegistry();
