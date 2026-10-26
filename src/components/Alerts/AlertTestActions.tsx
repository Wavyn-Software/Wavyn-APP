// src/components/Dashboard/DashboardActions.tsx

"use client";

import { CircleEuro, Crown, Gem, Gift, Heart, type LucideIcon, Star, Users } from "lucide-react";
import PanelSection from "@/components/Panel/PanelSection";
import PlatformTabs from "@/components/Panel/PlatformTabs";

import type { UserData } from "@/shared/models/UserData";
import { Platform } from "@/shared/platform/Platform";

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

const USER_MESSAGE = "Este es un mensaje enviado por el usuario, y como se vería en la notificación.";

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
    run(actions: Actions, user: UserData): void;
}

const follow = (label: string): TestAction => ({ label, icon: Heart, run: (a, user) => a.follow(user) });

const subscription = (label: string, options: () => Omit<SubscriptionOptions, "months"> = () => ({})): TestAction => ({
    label,
    icon: Star,
    run: (a, user) => a.subscribe(user, { ...options(), months: randomInt(12) })
});

const gifted = (label: string): TestAction => ({
    label,
    icon: Gift,
    run: (a, user) => a.subscribeGifted(user, { count: randomInt(10) })
});

const tip = (message?: string): TestAction => ({
    label: "Donación",
    icon: CircleEuro,
    run: (a, user) => a.tip(user, { amount: randomInt(1000), currency: "€", message })
});

const TEST_ACTIONS: Record<Platform, TestAction[]> = {
    [Platform.Twitch]: [
        follow("Follow"),
        subscription("Tier 1", () => ({ tier: "1", message: USER_MESSAGE })),
        subscription("Tier 2", () => ({ tier: "2", message: USER_MESSAGE })),
        subscription("Tier 3", () => ({ tier: "3" })),
        {
            label: "Prime",
            icon: Crown,
            run: (a, user) => a.subscribePrime(user, { tier: "prime", months: randomInt(12), message: USER_MESSAGE })
        },
        gifted("Suscripciones regaladas"),
        tip(USER_MESSAGE),
        { label: "Bits", icon: Gem, run: (a, user) => a.cheer(user, { bits: randomInt(10000), message: USER_MESSAGE }) },
        { label: "Raid", icon: Users, run: (a, user) => a.raid(user, { viewers: randomInt(1000) }) }
    ],
    [Platform.Kick]: [follow("Follow"), subscription("Suscripción"), gifted("Suscripciones regaladas"), tip()],
    [Platform.YouTube]: [follow("Suscripción"), subscription("Membresía"), gifted("Membresias regaladas"), tip()]
};

export default function DashboardActions({ platform, onPlatformChange, ...actions }: Readonly<Props>) {
    return (
        <PanelSection
            title="Simular eventos"
            description="Envía eventos de prueba al sistema de alertas."
            className="dashboard-actions"
        >
            <PlatformTabs
                value={platform}
                onChange={onPlatformChange}
            />

            <div className="dashboard-actions-tests">
                {TEST_ACTIONS[platform].map(({ label, icon: Icon, run }) => (
                    <button
                        key={label}
                        type="button"
                        className="panel-button"
                        onClick={() => run(actions, randomUser())}
                    >
                        <Icon size={15} />
                        <span>{label}</span>
                    </button>
                ))}
            </div>
        </PanelSection>
    );
}
