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
        <div className="dashboard-actions-content">
            <div className="dashboard-actions-header">
                <div>
                    <span className="dashboard-sectionEyebrow">Pruebas</span>

                    <h2>Simular eventos</h2>
                </div>

                <p>Envía eventos de prueba al sistema de alertas.</p>
            </div>

            <div className="dashboard-actions-groups">
                <div className="dashboard-actions-group">
                    <span>Follow</span>

                    <button onClick={() => follow("Pepito")}>Pepito</button>

                    <button onClick={() => follow("Juan")}>Juan</button>

                    <button onClick={() => follow("Ana")}>Ana</button>
                </div>

                <div className="dashboard-actions-group">
                    <span>Suscripciones</span>

                    <button onClick={() => subscribe("Pepito")}>Tier 2</button>

                    <button onClick={() => subscribe("Ana")}>Prime</button>

                    <button onClick={() => giftedSubscription("Juan")}>Regalada</button>
                </div>

                <div className="dashboard-actions-group">
                    <span>Otros</span>

                    <button onClick={() => raid("Ninja")}>Raid</button>

                    <button onClick={() => donation("Twitch")}>Donación</button>

                    <button onClick={() => cheer("Mundo")}>Cheer</button>
                </div>
            </div>
        </div>
    );
}
