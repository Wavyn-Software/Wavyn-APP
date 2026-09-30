// src/components/Dashboard/DashboardActions.tsx

"use client";

import { CircleEuro, Crown, Gem, Gift, Heart, Star, Users } from "lucide-react";
import { siKick, siTwitch, siYoutube } from "simple-icons";
import type { SimpleIcon } from "simple-icons";

import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";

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

const platforms: {
    id: Platform;
    name: string;
    icon: SimpleIcon;
}[] = [
    {
        id: Platform.Twitch,
        name: "Twitch",
        icon: siTwitch
    },
    {
        id: Platform.Kick,
        name: "Kick",
        icon: siKick
    },
    {
        id: Platform.YouTube,
        name: "YouTube",
        icon: siYoutube
    }
];

export default function DashboardActions({
    platform,
    onPlatformChange,
    follow,
    subscribe,
    raid,
    tip,
    cheer,
    subscribeGifted,
    subscribePrime
}: Readonly<Props>) {
    const randomUsernameResult = randomUsername();

    const userResultData = {
        displayName: randomUsernameResult,
        username: randomUsernameResult.toLocaleLowerCase(),
        avatar: ""
    };

    return (
        <div className="dashboard-actions-content">
            <div className="dashboard-actions-header">
                <div>
                    <span className="dashboard-sectionEyebrow">Pruebas</span>

                    <h2>Simular eventos</h2>
                </div>

                <p>Envía eventos de prueba al sistema de alertas.</p>
            </div>

            <div className="dashboard-actions-platforms">
                {platforms.map(item => (
                    <button
                        key={item.id}
                        type="button"
                        className={`dashboard-actions-platform ${
                            platform === item.id ? "dashboard-actions-platform--active" : ""
                        }`}
                        onClick={() => onPlatformChange(item.id)}
                    >
                        <SimpleIconComponent
                            icon={item.icon}
                            size={16}
                        />

                        <span>{item.name}</span>
                    </button>
                ))}
            </div>

            <div className="dashboard-actions-tests">
                {platform === Platform.Twitch && (
                    <>
                        <button
                            type="button"
                            onClick={() => follow(userResultData)}
                        >
                            <Heart size={16} />
                            <span>Follow</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                subscribe(userResultData, {
                                    tier: "1",
                                    months: Math.floor(Math.random() * 12) + 1,
                                    message: "Este es un mensaje enviado por el usuario, y como se vería en la notificación."
                                })
                            }
                        >
                            <Star size={16} />
                            <span>Tier 1</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                subscribe(userResultData, {
                                    tier: "2",
                                    months: Math.floor(Math.random() * 12) + 1,
                                    message: "Este es un mensaje enviado por el usuario, y como se vería en la notificación."
                                })
                            }
                        >
                            <Star size={16} />
                            <span>Tier 2</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                subscribe(userResultData, {
                                    tier: "3",
                                    months: Math.floor(Math.random() * 12) + 1
                                })
                            }
                        >
                            <Star size={16} />
                            <span>Tier 3</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                subscribePrime(userResultData, {
                                    tier: "prime",
                                    months: Math.floor(Math.random() * 12) + 1,
                                    message: "Este es un mensaje enviado por el usuario, y como se vería en la notificación."
                                })
                            }
                        >
                            <Crown size={16} />
                            <span>Prime</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                subscribeGifted(userResultData, {
                                    count: Math.floor(Math.random() * 10) + 1
                                })
                            }
                        >
                            <Gift size={16} />
                            <span>Suscripciones regaladas</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                tip(userResultData, {
                                    amount: Math.floor(Math.random() * 1000) + 1,
                                    currency: "€",
                                    message: "Este es un mensaje enviado por el usuario, y como se vería en la notificación."
                                })
                            }
                        >
                            <CircleEuro size={16} />
                            <span>Donación</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                cheer(userResultData, {
                                    bits: Math.floor(Math.random() * 10000) + 1,
                                    message: "Este es un mensaje enviado por el usuario, y como se vería en la notificación."
                                })
                            }
                        >
                            <Gem size={16} />
                            <span>Bits</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                raid(userResultData, {
                                    viewers: Math.floor(Math.random() * 1000) + 1
                                })
                            }
                        >
                            <Users size={16} />
                            <span>Raid</span>
                        </button>
                    </>
                )}

                {platform === Platform.Kick && (
                    <>
                        <button
                            type="button"
                            onClick={() => follow(userResultData)}
                        >
                            <Heart size={16} />
                            <span>Follow</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                subscribe(userResultData, {
                                    months: Math.floor(Math.random() * 12) + 1
                                })
                            }
                        >
                            <Star size={16} />
                            <span>Suscripción</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                subscribeGifted(userResultData, {
                                    count: Math.floor(Math.random() * 10) + 1
                                })
                            }
                        >
                            <Gift size={16} />
                            <span>Suscripciones regaladas</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                tip(userResultData, {
                                    amount: Math.floor(Math.random() * 1000) + 1,
                                    currency: "€"
                                })
                            }
                        >
                            <CircleEuro size={16} />
                            <span>Donación</span>
                        </button>
                    </>
                )}

                {platform === Platform.YouTube && (
                    <>
                        <button
                            type="button"
                            onClick={() => follow(userResultData)}
                        >
                            <Heart size={16} />
                            <span>Suscripción</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                subscribe(userResultData, {
                                    months: Math.floor(Math.random() * 12) + 1
                                })
                            }
                        >
                            <Star size={16} />
                            <span>Membresía</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                subscribeGifted(userResultData, {
                                    count: Math.floor(Math.random() * 10) + 1
                                })
                            }
                        >
                            <Gift size={16} />
                            <span>Membresias regaladas</span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                tip(userResultData, {
                                    amount: Math.floor(Math.random() * 1000) + 1,
                                    currency: "€"
                                })
                            }
                        >
                            <CircleEuro size={16} />
                            <span>Donación</span>
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
