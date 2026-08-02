// src/components/Twitch/TwitchCard.tsx
"use client";

import useTwitch from "@/hooks/useTwitch";

export default function TwitchCard() {
    const { connected, user, loading } = useTwitch();

    if (loading) {
        return (
            <section className="dashboard-card">
                <h2>Twitch</h2>

                <p>Cargando...</p>
            </section>
        );
    }

    return (
        <section className="dashboard-card">
            <div className="dashboard-card-header">
                <h2>Twitch</h2>
            </div>

            {connected && user ? (
                <>
                    <div className="twitch-user">
                        <img
                            src={user.profileImage}
                            alt={user.displayName}
                        />

                        <div>
                            <strong>{user.displayName}</strong>

                            <small>@{user.login}</small>
                        </div>
                    </div>

                    <div className="twitch-actions">
                        <button
                            type="button"
                            onClick={() => {
                                window.location.href = "/api/twitch/disconnect";
                            }}
                        >
                            Desconectar
                        </button>

                        <button
                            type="button"
                            disabled
                        >
                            Importar historial
                        </button>
                    </div>
                </>
            ) : (
                <>
                    <p>No hay ninguna cuenta conectada.</p>

                    <button
                        type="button"
                        onClick={() => {
                            window.location.href = "/api/twitch/login";
                        }}
                    >
                        Conectar con Twitch
                    </button>
                </>
            )}
        </section>
    );
}
