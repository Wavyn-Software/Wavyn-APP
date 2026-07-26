// src/components/Dashboard/DashboardActions.tsx

"use client";

import { Euro, Crown, Gem, Gift, Heart, Star, Users } from "lucide-react";

interface SubscriptionOptions {
    tier: "1" | "2" | "3";
    isPrime?: boolean;
}

interface SubscriptionGiftOptions {
    count: number;
}

interface Props {
    follow(user: string): void;

    subscribe(user: string, options: SubscriptionOptions): void;

    raid(user: string): void;

    donation(user: string): void;

    cheer(user: string): void;

    giftedSubscription(user: string, options: SubscriptionGiftOptions): void;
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

export default function DashboardActions({ follow, subscribe, raid, donation, cheer, giftedSubscription }: Readonly<Props>) {
    return (
        <div className="dashboard-actions-content">
            <div className="dashboard-actions-header">
                <div>
                    <span className="dashboard-sectionEyebrow">Pruebas</span>

                    <h2>Simular eventos</h2>
                </div>

                <p>Envía eventos de prueba al sistema de alertas.</p>
            </div>

            <div className="dashboard-actions-tests">
                <button
                    type="button"
                    onClick={() => follow(randomUsername())}
                >
                    <Heart size={16} />

                    <span>Follow</span>
                </button>

                <button
                    type="button"
                    onClick={() =>
                        subscribe(randomUsername(), {
                            tier: "1"
                        })
                    }
                >
                    <Star size={16} />

                    <span>Tier 1</span>
                </button>

                <button
                    type="button"
                    onClick={() =>
                        subscribe(randomUsername(), {
                            tier: "2"
                        })
                    }
                >
                    <Star size={16} />

                    <span>Tier 2</span>
                </button>

                <button
                    type="button"
                    onClick={() =>
                        subscribe(randomUsername(), {
                            tier: "3"
                        })
                    }
                >
                    <Star size={16} />

                    <span>Tier 3</span>
                </button>

                <button
                    type="button"
                    onClick={() =>
                        subscribe(randomUsername(), {
                            tier: "1",
                            isPrime: true
                        })
                    }
                >
                    <Crown size={16} />

                    <span>Prime</span>
                </button>

                <button
                    type="button"
                    onClick={() => giftedSubscription(randomUsername(), { count: Math.floor(Math.random() * 10) + 1 })}
                >
                    <Gift size={16} />

                    <span>Suscripciones regaladas</span>
                </button>

                <button
                    type="button"
                    onClick={() => donation(randomUsername())}
                >
                    <Euro size={16} />

                    <span>Donación</span>
                </button>

                <button
                    type="button"
                    onClick={() => cheer(randomUsername())}
                >
                    <Gem size={16} />

                    <span>Bits</span>
                </button>

                <button
                    type="button"
                    onClick={() => raid(randomUsername())}
                >
                    <Users size={16} />

                    <span>Raid</span>
                </button>
            </div>
        </div>
    );
}
