// src/components/Dashboard/DashboardActions.tsx
"use client";

interface Props {
    follow(user: string): void;
    subscribe(user: string): void;
    raid(user: string): void;
    donation(user: string): void;
    cheer(user: string): void;
    giftedSubscription(user: string): void;
}

export default function DashboardActions({ follow, subscribe, raid, donation, cheer, giftedSubscription }: Readonly<Props>) {
    return (
        <>
            <h1>Pruebas</h1>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                <button onClick={() => follow("Pepito")}>Follow Pepito</button>
                <button onClick={() => follow("Juan")}>Follow Juan</button>
                <button onClick={() => follow("Ana")}>Follow Ana</button>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                <button onClick={() => subscribe("Pepito")}>Sub Tier 2</button>
                <button onClick={() => subscribe("Ana")}>Prime</button>
                <button onClick={() => subscribe("Juan")}>Gifted</button>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                <button onClick={() => raid("Ninja")}>Raid</button>
                <button onClick={() => donation("Twitch")}>Donación</button>
                <button onClick={() => cheer("Mundo")}>Cheer</button>
                <button onClick={() => giftedSubscription("Mundo")}>Sub Regalada</button>
            </div>
        </>
    );
}
