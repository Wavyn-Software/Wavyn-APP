"use client";

import { LoaderCircle, LogIn, LogOut } from "lucide-react";

interface Props {
    provider: string;

    connected: boolean;

    loading?: boolean;

    color: string;

    onLogin(): void;

    onLogout(): Promise<void> | void;
}

export default function OAuthConnectionButton({
    provider,
    connected,
    loading = false,
    color,
    onLogin,
    onLogout
}: Readonly<Props>) {
    if (loading) {
        return (
            <button
                type="button"
                className="oauth-connection-button oauth-connection-button--loading"
                disabled
            >
                <LoaderCircle
                    size={16}
                    className="oauth-connection-button-spinner"
                />

                <span>Cargando...</span>
            </button>
        );
    }

    if (!connected) {
        return (
            <button
                type="button"
                className="oauth-connection-button oauth-connection-button--connect"
                style={
                    {
                        "--oauth-color": color
                    } as React.CSSProperties
                }
                onClick={onLogin}
            >
                <LogIn size={16} />

                <span>Conectar {provider}</span>
            </button>
        );
    }

    return (
        <button
            type="button"
            className="oauth-connection-button oauth-connection-button--disconnect"
            onClick={() => {
                void onLogout();
            }}
        >
            <LogOut size={16} />

            <span>Desconectar</span>
        </button>
    );
}
