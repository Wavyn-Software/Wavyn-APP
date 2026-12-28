// src/components/Layout/ReconnectButton.tsx

import { t } from "@wavyn/core/i18n";
import { LogIn } from "lucide-react";
import { useRef } from "react";

import useEvent from "@/core/events/useEvent";
import startLogin from "@/lib/startLogin";

import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";
import { PLATFORM_LABELS, type Platform } from "@wavyn/core/shared/Platform";
import { MessageType } from "@/shared/socket/MessageType";

interface ReconnectButtonProps {
    platform: Platform;
    /** Al volver a conectar la cuenta (con un token nuevo), para recargar lo que pedía permisos. */
    onConnected?: () => void;
    className?: string;
}

/** Botón de volver a iniciar sesión en una plataforma, para cuando le faltan permisos a la cuenta. */
export default function ReconnectButton({ platform, onConnected, className = "panel-button" }: ReconnectButtonProps) {
    // El token de antes del clic: la cuenta está conectada de nuevo cuando llega otro.
    const pending = useRef<{ expiresAt?: number | null } | null>(null);
    const lastExpiresAt = useRef<number | null | undefined>(undefined);

    useEvent<ApplicationStatus>(MessageType.ApplicationStatusUpdated, status => {
        const moderation = status.streamElements[platform]?.widgetModeration;
        const expiresAt = moderation?.connected ? moderation.expiresAt : null;

        if (pending.current && moderation?.connected && expiresAt !== pending.current.expiresAt) {
            pending.current = null;
            onConnected?.();
        }

        lastExpiresAt.current = expiresAt;
    });

    return (
        <button
            type="button"
            className={className}
            onClick={() => {
                pending.current = { expiresAt: lastExpiresAt.current };
                startLogin(platform);
            }}
        >
            <LogIn size={13} />
            {t("app.layout.signInAgain", { platform: PLATFORM_LABELS[platform] })}
        </button>
    );
}
