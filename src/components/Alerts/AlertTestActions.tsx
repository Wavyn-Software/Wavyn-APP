// src/components/Alerts/AlertTestActions.tsx

import type { LucideIcon } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import { EVENT_TYPE_COLORS, EVENT_TYPE_ICONS } from "@/lib/eventIcons";
import StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import PlatformTabs from "@wavyn/core/components/Panel/PlatformTabs";

import type { UserData } from "@/shared/models/UserData";
import { Platform } from "@wavyn/core/shared/Platform";

interface SubscriptionOptions {
    tier?: "1" | "2" | "3" | "prime";
    months?: number;
    message?: string;
}

interface SubscriptionGiftedOptions {
    count: number;
}

interface RaidOptions {
    viewers: number;
}

interface TipOptions {
    amount: number;
    currency: string;
    message?: string;
}

interface CheerOptions {
    bits: number;
    message?: string;
}

interface RedemptionOptions {
    reward: string;
    cost: number;
    message?: string;
}

interface KicksOptions {
    kicks: number;
    gift: string;
    message?: string;
}

interface Props {
    platform: Platform;

    onPlatformChange(platform: Platform): void;

    follow(user: UserData): void;

    subscribe(user: UserData, options: SubscriptionOptions): void;

    raid(user: UserData, options: RaidOptions): void;

    tip(user: UserData, options: TipOptions): void;

    cheer(user: UserData, options: CheerOptions): void;

    subscribeGifted(user: UserData, options: SubscriptionGiftedOptions): void;

    subscribePrime(user: UserData, options: SubscriptionOptions): void;

    redemption(user: UserData, options: RedemptionOptions): void;

    kicks(user: UserData, options: KicksOptions): void;
}

const usernamePrefixes = [
    "Shadow",
    "Dark",
    "Neo",
    "Pixel",
    "Ghost",
    "Nova",
    "Frost",
    "Fire",
    "Cyber",
    "Royal",
    "Epic",
    "Night",
    "Wolf",
    "Storm",
    "Dragon",
    "Raven",
    "Toxic",
    "Turbo",
    "Lucky",
    "Crazy"
];

const usernameNames = [
    "Gamer",
    "Player",
    "Hunter",
    "Knight",
    "Ninja",
    "Wizard",
    "Panda",
    "Fox",
    "Wolf",
    "Dragon",
    "Phoenix",
    "Viking",
    "Samurai",
    "Guardian",
    "Legend",
    "Master",
    "Rider",
    "Sniper",
    "Warrior",
    "Streamer"
];

function randomItem<T>(items: T[]): T {
    return items[Math.floor(Math.random() * items.length)];
}

function randomUsername() {
    const prefix = randomItem(usernamePrefixes);
    const name = randomItem(usernameNames);
    const number = Math.floor(Math.random() * 9999);
    const separators = ["", "_"];
    const separator = randomItem(separators);

    return `${prefix}${separator}${name}${number}`;
}

const userMessage = () => t("app.alertTestActions.thisIsAMessageSentBy");

function randomInt(max: number) {
    return Math.floor(Math.random() * max) + 1;
}

function randomUser(): UserData {
    const name = randomUsername();

    return { displayName: name, username: name.toLocaleLowerCase(), avatar: "" };
}

type Actions = Omit<Props, "platform" | "onPlatformChange">;

interface TestAction {
    label: string;
    icon: LucideIcon;
    /** Color del icono: el del tipo de evento (src/lib/eventIcons.ts). */
    color: string;
    run(actions: Actions, user: UserData): void;
}

const follow = (label: string): TestAction => ({
    label,
    icon: EVENT_TYPE_ICONS[StreamElementsEventType.Follow],
    color: EVENT_TYPE_COLORS[StreamElementsEventType.Follow],
    run: (a, user) => a.follow(user)
});

const subscription = (label: string, options: () => Omit<SubscriptionOptions, "months"> = () => ({})): TestAction => ({
    label,
    icon: EVENT_TYPE_ICONS[StreamElementsEventType.Subscribe],
    color: EVENT_TYPE_COLORS[StreamElementsEventType.Subscribe],
    run: (a, user) => a.subscribe(user, { ...options(), months: randomInt(12) })
});

const gifted = (label: string): TestAction => ({
    label,
    icon: EVENT_TYPE_ICONS[StreamElementsEventType.SubscribeGifted],
    color: EVENT_TYPE_COLORS[StreamElementsEventType.SubscribeGifted],
    run: (a, user) => a.subscribeGifted(user, { count: randomInt(10) })
});

const tip = (message?: string): TestAction => ({
    label: t("app.alertRegistry.donation"),
    icon: EVENT_TYPE_ICONS[StreamElementsEventType.Tip],
    color: EVENT_TYPE_COLORS[StreamElementsEventType.Tip],
    run: (a, user) => a.tip(user, { amount: randomInt(1000), currency: "€", message })
});

const TEST_KICK_GIFTS = ["Rage Quit", "Hype", "Full Send", "Hell Yeah"];

const testRewards = () => [
    t("app.alertTestActions.hydrate"),
    t("app.alertTestActions.chooseTheNextSong"),
    t("app.alertTestActions.do10PushUps"),
    t("app.alertTestActions.onStreamShoutOut")
];

const redemption = (): TestAction => ({
    label: t("chatEvents.points"),
    icon: EVENT_TYPE_ICONS[StreamElementsEventType.Redemption],
    color: EVENT_TYPE_COLORS[StreamElementsEventType.Redemption],
    run: (a, user) => a.redemption(user, { reward: randomItem(testRewards()), cost: randomInt(5000), message: userMessage() })
});

const createTestActions = (): Record<Platform, TestAction[]> => ({
    [Platform.Twitch]: [
        follow("Follow"),
        subscription("Tier 1", () => ({ tier: "1", message: userMessage() })),
        subscription("Tier 2", () => ({ tier: "2", message: userMessage() })),
        subscription("Tier 3", () => ({ tier: "3" })),
        {
            label: "Prime",
            icon: EVENT_TYPE_ICONS[StreamElementsEventType.SubscribePrime],
            color: EVENT_TYPE_COLORS[StreamElementsEventType.SubscribePrime],
            run: (a, user) => a.subscribePrime(user, { tier: "prime", months: randomInt(12), message: userMessage() })
        },
        gifted(t("app.alertTestActions.giftedSubs")),
        tip(userMessage()),
        {
            label: "Bits",
            icon: EVENT_TYPE_ICONS[StreamElementsEventType.Cheer],
            color: EVENT_TYPE_COLORS[StreamElementsEventType.Cheer],
            run: (a, user) => a.cheer(user, { bits: randomInt(10000), message: userMessage() })
        },
        {
            label: "Raid",
            icon: EVENT_TYPE_ICONS[StreamElementsEventType.Raid],
            color: EVENT_TYPE_COLORS[StreamElementsEventType.Raid],
            run: (a, user) => a.raid(user, { viewers: randomInt(1000) })
        },
        redemption()
    ],
    [Platform.Kick]: [
        follow("Follow"),
        subscription(t("userCard.subscription")),
        gifted(t("app.alertTestActions.giftedSubs")),
        tip(),
        {
            label: "KICKs",
            icon: EVENT_TYPE_ICONS[StreamElementsEventType.Kicks],
            color: EVENT_TYPE_COLORS[StreamElementsEventType.Kicks],
            run: (a, user) => a.kicks(user, { kicks: randomInt(5000), gift: randomItem(TEST_KICK_GIFTS), message: userMessage() })
        },
        redemption()
    ],
    [Platform.YouTube]: [
        follow(t("userCard.subscription")),
        subscription(t("app.alertRegistry.membership")),
        gifted(t("app.alertRegistry.giftedMemberships")),
        tip()
    ]
});

/** Hasta 6 botones, todos en una fila; con más, en dos filas iguales (Twitch: 2 filas de 5). */
function columnsFor(count: number) {
    return count <= 6 ? count : Math.ceil(count / 2);
}

export default function AlertTestActions({ platform, onPlatformChange, ...actions }: Readonly<Props>) {
    const testActions = createTestActions()[platform];

    return (
        <PanelSection
            title={t("app.alertTestActions.simulateEvents")}
            description={t("app.alertTestActions.sendsTestEventsToTheAlert")}
            className="dashboard-actions"
        >
            <PlatformTabs
                value={platform}
                onChange={onPlatformChange}
            />

            <div
                className="dashboard-actions-tests"
                style={{ "--test-columns": columnsFor(testActions.length) } as React.CSSProperties}
            >
                {testActions.map(({ label, icon: Icon, color, run }) => (
                    <button
                        key={label}
                        type="button"
                        className="panel-button"
                        onClick={() => run(actions, randomUser())}
                    >
                        <Icon
                            size={15}
                            style={{ color }}
                        />
                        <span>{label}</span>
                    </button>
                ))}
            </div>
        </PanelSection>
    );
}
