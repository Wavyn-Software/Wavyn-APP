// src/components/Redemptions/RedemptionActions.tsx

import { Check, CheckCircle2, Info, LoaderCircle, Undo2, XCircle } from "lucide-react";
import { useState } from "react";

import { useToast } from "@wavyn/core/toast/ToastContext";
import { apiRequest } from "@wavyn/core/lib/api";

import type { RedemptionAction, RedemptionInfo } from "@/shared/models/Redemption";
import { PLATFORM_LABELS, type Platform } from "@wavyn/core/shared/Platform";

interface Props {
    platform: Platform;
    redemption: RedemptionInfo;
    className?: string;
}

/**
 * Completar o rechazar (devolviendo los puntos) un canje, en el feed de actividad y el Multi Chat. El estado nuevo llega
 * por el socket (RedemptionUpdated / AlertsUpdated) a todos los paneles abiertos.
 */
export default function RedemptionActions({ platform, redemption, className = "" }: Readonly<Props>) {
    const toast = useToast();
    const [loading, setLoading] = useState<RedemptionAction | null>(null);

    const label = PLATFORM_LABELS[platform];

    async function resolve(action: RedemptionAction) {
        setLoading(action);

        try {
            await apiRequest("/api/redemptions", {
                method: "POST",
                body: { platform, id: redemption.id, action },
                fallbackError: "No se pudo actualizar la recompensa."
            });

            toast.success({
                title: action === "complete" ? "Recompensa completada" : "Recompensa rechazada",
                message: action === "reject" ? `Se han devuelto ${redemption.cost.toLocaleString("es-ES")} puntos.` : undefined
            });
        } catch (error) {
            toast.error({
                title: action === "complete" ? "No se pudo completar la recompensa" : "No se pudo rechazar la recompensa",
                message: error instanceof Error ? error.message : undefined
            });
        } finally {
            setLoading(null);
        }
    }

    if (redemption.status === "fulfilled") {
        return (
            <span className={`redemption-status redemption-status--fulfilled ${className}`}>
                <CheckCircle2 size={12} />
                Completado
            </span>
        );
    }

    if (redemption.status === "canceled") {
        return (
            <span className={`redemption-status redemption-status--canceled ${className}`}>
                <XCircle size={12} />
                Rechazado · puntos devueltos
            </span>
        );
    }

    if (!redemption.manageable) {
        return (
            <span
                className={`redemption-status redemption-status--external ${className}`}
                title={`${label} solo deja completar o rechazar las recompensas creadas por Wavyn. Esta se gestiona desde el panel de ${label}.`}
            >
                <Info size={12} />
                Pendiente · se gestiona desde {label}
            </span>
        );
    }

    return (
        <div className={`redemption-actions ${className}`}>
            <button
                type="button"
                className="redemption-actions__button redemption-actions__button--complete"
                disabled={loading !== null}
                onClick={() => void resolve("complete")}
            >
                {loading === "complete" ? (
                    <LoaderCircle
                        size={13}
                        className="redemption-actions__spinner"
                    />
                ) : (
                    <Check size={13} />
                )}
                Completar
            </button>

            <button
                type="button"
                className="redemption-actions__button redemption-actions__button--reject"
                title="Rechazar la recompensa y devolver los puntos"
                disabled={loading !== null}
                onClick={() => void resolve("reject")}
            >
                {loading === "reject" ? (
                    <LoaderCircle
                        size={13}
                        className="redemption-actions__spinner"
                    />
                ) : (
                    <Undo2 size={13} />
                )}
                Rechazar
            </button>
        </div>
    );
}
