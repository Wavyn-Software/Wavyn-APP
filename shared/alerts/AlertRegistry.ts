// shared/alerts/AlertRegistry.ts
import { getLocale, type Locale } from "@wavyn/core/i18n";
import { t } from "@wavyn/core/i18n";
import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";
import StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import { Platform } from "@wavyn/core/shared/Platform";

import createAlertDefinition, { type AlertSpec } from "./createAlertDefinition";
import EmptyAlert from "./EmptyAlert";

/** Las alertas de cada plataforma, con sus textos en el idioma actual. */
function createSpecs(): Record<Platform, AlertSpec[]> {
    const Follow: AlertSpec = {
        id: StreamElementsEventType.Follow,
        title: "Follow",
        icon: "❤️",
        variables: [{ name: "user", description: t("app.alertRegistry.userName") }]
    };

    const Subscribe: AlertSpec = {
        id: StreamElementsEventType.Subscribe,
        title: t("userCard.subscription"),
        icon: "⭐",
        variables: [
            { name: "user", description: t("app.alertRegistry.nameOfTheUserWhoSubscribed") },
            { name: "months", description: t("app.alertRegistry.numberOfMonthsOfTheSubscription") },
            { name: "tier", description: t("app.alertRegistry.subscriptionTier12Or3") }
        ],
        variantsRule: { field: "months", label: t("app.alertRegistry.months"), min: 0, step: 1 }
    };

    const SubscribeGifted: AlertSpec = {
        id: StreamElementsEventType.SubscribeGifted,
        title: t("app.alertRegistry.giftedSubscription"),
        icon: "🎁",
        variables: [
            { name: "user", description: t("app.alertRegistry.nameOfTheUserWhoGifted") },
            { name: "count", description: t("app.alertRegistry.numberOfGiftedSubscriptions") }
        ],
        variantsRule: { field: "count", label: t("app.alertRegistry.giftedSubscriptions"), min: 0, step: 1 }
    };

    const SubscribePrime: AlertSpec = {
        id: StreamElementsEventType.SubscribePrime,
        title: t("app.alertRegistry.primeSubscription"),
        icon: "👑",
        variables: [
            { name: "user", description: t("app.alertRegistry.nameOfTheUserWhoSubscribes") },
            { name: "months", description: t("app.alertRegistry.numberOfMonthsOfTheSubscription") }
        ],
        variantsRule: { field: "months", label: t("app.alertRegistry.months"), min: 0, step: 1 }
    };

    const Raid: AlertSpec = {
        id: StreamElementsEventType.Raid,
        title: "Raid",
        icon: "👥",
        variables: [
            { name: "user", description: t("app.alertRegistry.nameOfTheUserWhoStarts") },
            { name: "viewers", description: t("app.alertRegistry.numberOfViewersInTheRaid") }
        ],
        variantsRule: { field: "viewers", label: t("app.alertRegistry.viewers"), min: 0, step: 1 }
    };

    const Tip: AlertSpec = {
        id: StreamElementsEventType.Tip,
        title: t("app.alertRegistry.donation"),
        icon: "💶",
        variables: [
            { name: "user", description: t("app.alertRegistry.nameOfTheUserWhoDonates") },
            { name: "amount", description: t("app.alertRegistry.amountDonated") },
            { name: "currency", description: t("app.alertRegistry.currencyOfTheDonation") }
        ],
        variantsRule: { field: "amount", label: t("app.alertRegistry.donation"), min: 0, step: 1 }
    };

    const Cheer: AlertSpec = {
        id: StreamElementsEventType.Cheer,
        title: "Cheer",
        icon: "💎",
        variables: [
            { name: "user", description: t("app.alertRegistry.nameOfTheUserWhoCheers") },
            { name: "bits", description: t("app.alertRegistry.numberOfBitsSent") }
        ],
        variantsRule: { field: "bits", label: "Bits", min: 0, step: 1 }
    };

    /*
     * Puntos del canal: variantes por recompensa (y por coste), y una recompensa concreta se puede dejar sin alerta.
     */
    const Redemption: AlertSpec = {
        id: StreamElementsEventType.Redemption,
        title: t("chatEvents.points"),
        icon: "🎯",
        variables: [
            { name: "user", description: t("app.alertRegistry.nameOfTheUserWhoRedeems") },
            { name: "reward", description: t("app.alertRegistry.nameOfTheReward") },
            { name: "cost", description: t("app.alertRegistry.pointsTheRewardCosts") },
            { name: "message", description: t("app.alertRegistry.textTheUserWritesWhenRedeeming") }
        ],
        variantsRule: {
            field: "cost",
            label: t("chatEvents.points"),
            min: 0,
            step: 1,
            // Cada recompensa tiene un coste fijo: las variantes se eligen solo por la recompensa.
            withoutThreshold: true,
            selector: {
                field: "rewardId",
                label: t("moderationLog.label.redemption"),
                description: t("app.alertRegistry.limitThisVariantToOneReward"),
                options: [{ value: "all", label: t("app.alertRegistry.allRewards") }],
                source: "rewards"
            }
        }
    };

    /*
     * KICKs de Kick: como los bits de Twitch, con variantes por cantidad.
     */
    const Kicks: AlertSpec = {
        id: StreamElementsEventType.Kicks,
        title: "KICKs",
        icon: "💚",
        variables: [
            { name: "user", description: t("app.alertRegistry.nameOfTheUserWhoSends") },
            { name: "kicks", description: t("app.alertRegistry.numberOfKICKsSent") },
            { name: "gift", description: t("app.alertRegistry.nameOfTheGiftRageQuit") },
            { name: "message", description: t("app.alertRegistry.messageSentWithTheKICKs") }
        ],
        variantsRule: { field: "kicks", label: "KICKs", min: 0, step: 1 }
    };

    /*
     * Twitch permite limitar las variantes de suscripción por tier.
     */
    const TwitchSubscribe: AlertSpec = {
        ...Subscribe,
        variantsRule: {
            field: "months",
            label: t("app.alertRegistry.months"),
            min: 0,
            step: 1,
            selector: {
                field: "tier",
                label: "Tier",
                description: t("app.alertRegistry.limitThisVariantToASpecific"),
                options: [
                    { value: "all", label: t("app.alertRegistry.allTiers") },
                    { value: "1", label: "Tier 1" },
                    { value: "2", label: "Tier 2" },
                    { value: "3", label: "Tier 3" }
                ]
            }
        }
    };

    /*
     * En YouTube, seguir es "suscribirse" y suscribirse es "hacerse miembro".
     */
    const YouTubeFollow: AlertSpec = { ...Follow, title: t("userCard.subscription") };

    const YouTubeSubscribe: AlertSpec = {
        ...Subscribe,
        title: t("app.alertRegistry.membership"),
        variables: [
            { name: "user", description: t("app.alertRegistry.nameOfTheUserWithThe") },
            { name: "months", description: t("app.alertRegistry.numberOfMonthsOfTheMembership") },
            { name: "tier", description: t("app.alertRegistry.membershipTier12Or3") }
        ]
    };

    const YouTubeSubscribeGifted: AlertSpec = {
        ...SubscribeGifted,
        title: t("app.alertRegistry.giftedMembership"),
        variables: [
            { name: "user", description: t("app.alertRegistry.nameOfTheUserWhoGifted2") },
            { name: "count", description: t("app.alertRegistry.numberOfGiftedMemberships") }
        ],
        variantsRule: { field: "count", label: t("app.alertRegistry.giftedMemberships"), min: 0, step: 1 }
    };

    return {
        [Platform.Twitch]: [Follow, TwitchSubscribe, SubscribeGifted, SubscribePrime, Raid, Tip, Cheer, Redemption],

        [Platform.Kick]: [Follow, Subscribe, SubscribeGifted, Tip, Kicks, Redemption],

        [Platform.YouTube]: [YouTubeFollow, YouTubeSubscribe, YouTubeSubscribeGifted, Tip]
    };
}

type AlertDefinitions = Record<Platform, AlertDefinition[]>;

/** Las definiciones ya creadas de cada idioma: siempre las mismas mientras no cambie. */
const definitions = new Map<Locale, AlertDefinitions>();

function getDefinitions(): AlertDefinitions {
    const locale = getLocale();
    let current = definitions.get(locale);

    if (!current) {
        current = Object.fromEntries(
            Object.entries(createSpecs()).map(([platform, specs]) => [
                platform,
                specs.map(spec => createAlertDefinition(platform as Platform, spec))
            ])
        ) as AlertDefinitions;

        definitions.set(locale, current);
    }

    return current;
}

export function getAlerts(platform: Platform): AlertDefinition[] {
    const alerts = getDefinitions()[platform];

    return alerts?.length ? alerts : [EmptyAlert];
}

/**
 * Definición de una alerta para una plataforma. Si la plataforma no la tiene,
 * se usa la de Twitch, que incluye todos los tipos.
 */
export function getAlertDefinition(platform: Platform, type: string): AlertDefinition | undefined {
    return (
        getDefinitions()[platform]?.find(definition => definition.id === type) ??
        getDefinitions()[Platform.Twitch].find(definition => definition.id === type)
    );
}
