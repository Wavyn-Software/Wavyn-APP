// server/modules/alerts/resolvers/subscriptionUtils.ts
export interface SubscriptionPayload {
    user: string;
    tier?: string;
    months?: number;
}

export interface SubscriptionSummary {
    tierLabel: string;
    monthsLabel: string;
}

export function getSubscriptionSummary(payload: SubscriptionPayload): SubscriptionSummary {
    const tier = payload.tier ?? "1";
    const months = Number(payload.months ?? 1);

    const monthsLabel = months > 1 ? `${months} meses` : "1 mes";

    return {
        tierLabel: `Tier ${tier}`,
        monthsLabel
    };
}
