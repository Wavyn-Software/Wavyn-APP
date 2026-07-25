export interface SubscriptionPayload {
    user: string;
    tier?: string;
    isPrime?: boolean;
    isGifted?: boolean;
    isResub?: boolean;
    months?: number;
}

export interface SubscriptionSummary {
    tierLabel: string;
    modeLabel: string;
    monthsLabel: string;
}

export function getSubscriptionSummary(payload: SubscriptionPayload): SubscriptionSummary {
    const tier = payload.tier ?? "1";
    const isPrime = payload.isPrime === true;
    const isGifted = payload.isGifted === true;
    const isResub = payload.isResub === true;
    const months = Number(payload.months ?? 1);

    const tierLabel = isPrime ? "Prime" : tier === "3" ? "Tier 3" : tier === "2" ? "Tier 2" : "Tier 1";
    const modeLabel = isGifted ? "regalada" : isResub ? "renovada" : "nueva";
    const monthsLabel = months > 1 ? `${months} meses` : "1 mes";

    return {
        tierLabel,
        modeLabel,
        monthsLabel
    };
}
