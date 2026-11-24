// src/components/Layout/PlatformDisconnectListener.tsx

"use client";

import { useRouter } from "next/navigation";

import useEvent from "@/core/events/useEvent";
import { useToast } from "@/core/toast/ToastContext";
import openExternal from "@/lib/openExternal";

import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";
import { PLATFORM_LABELS, Platform } from "@/shared/platform/Platform";
import { MessageType } from "@/shared/socket/MessageType";

const DASHBOARD_URL = "/dashboard";

/**
 * Avisa con un toast cuando una plataforma se desconecta sola (token que ya no se puede renovar, faltan permisos...):
 * hay que volver a conectarla desde el dashboard, y al hacer clic se va allí.
 *
 * Está en el layout raíz, así que también se monta en los overlays: ahí no se muestra, para que no salga en el directo.
 */
export default function PlatformDisconnectListener() {
    const toast = useToast();
    const router = useRouter();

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

        // En los paneles (docks de OBS) el dashboard se abre en el navegador: cambiar de página rompería el dock.
        const inPanel = Boolean(document.querySelector(".panel-root"));

        toast.error({
            // Id fijo: si se repite, se actualiza el mismo toast.
            id: `platform-disconnected-${platform}`,
            title: `${label} se ha desconectado`,
            message: reason ? `${reason} Vuelve a conectar la cuenta.` : "Vuelve a conectar la cuenta.",
            // No se cierra solo: hasta que se reconecte o se cierre.
            duration: 0,
            actionLabel: inPanel ? "Abrir el dashboard" : "Ir al dashboard",
            onClick: () => {
                if (inPanel) {
                    void openExternal(DASHBOARD_URL);
                } else {
                    router.push(DASHBOARD_URL);
                }
            }
        });
    });

    return null;
}
