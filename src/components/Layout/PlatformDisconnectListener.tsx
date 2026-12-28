// src/components/Layout/PlatformDisconnectListener.tsx

import { t } from "@wavyn/core/i18n";
import useEvent from "@/core/events/useEvent";
import { useToast } from "@wavyn/core/toast/ToastContext";
import startLogin from "@/lib/startLogin";

import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";
import { PLATFORM_LABELS, Platform } from "@wavyn/core/shared/Platform";
import { MessageType } from "@/shared/socket/MessageType";

/**
 * Avisa con un toast cuando una plataforma se desconecta sola (token que ya no se puede renovar, faltan permisos...):
 * con su botón se vuelve a iniciar sesión (en la ventana de Wavyn, en una ventana de la app; en un dock, en el navegador).
 *
 * Está en el layout raíz, así que también se monta en los overlays: ahí no se muestra, para que no salga en el directo.
 */
export default function PlatformDisconnectListener() {
    const toast = useToast();

    // Al volver a conectar la cuenta, el aviso ya no hace falta.
    useEvent<ApplicationStatus>(MessageType.ApplicationStatusUpdated, status => {
        for (const platform of Object.values(Platform)) {
            if (status.streamElements[platform]?.widgetModeration?.connected) {
                toast.dismiss(`platform-disconnected-${platform}`);
            }
        }
    });

    useEvent<{ platform: Platform; reason?: string }>(MessageType.PlatformDisconnected, ({ platform, reason }) => {
        if (document.querySelector(".overlay-root")) {
            return;
        }

        const label = PLATFORM_LABELS[platform] ?? platform;

        toast.error({
            // Id fijo: si se repite, se actualiza el mismo toast.
            id: `platform-disconnected-${platform}`,
            title: t("app.platformDisconnectListener.hasBeenDisconnected", { label }),
            message: reason
                ? t("app.platformDisconnectListener.reconnectTheAccount", { reason })
                : t("app.platformDisconnectListener.reconnectTheAccount2"),
            // No se cierra solo: hasta que se reconecte o se cierre.
            duration: 0,
            actionLabel: t("app.platformDisconnectListener.signInAgain"),
            onClick: () => startLogin(platform)
        });
    });

    return null;
}
