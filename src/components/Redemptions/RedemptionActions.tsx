// src/components/Redemptions/RedemptionActions.tsx

import { t } from "@wavyn/core/i18n";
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
                fallbackError: t("app.redemptionActions.couldntUpdateTheReward")
            });

            toast.success({
                title:
                    action === "complete"
                        ? t("app.redemptionActions.rewardCompleted")
                        : t("app.redemptionActions.rewardRejected"),
                message: action === "reject" ? t("app.rewards.refunded", { points: redemption.cost }) : undefined
            });
        } catch (error) {
            toast.error({
                title:
                    action === "complete"
                        ? t("app.redemptionActions.couldntCompleteTheReward")
                        : t("app.redemptionActions.couldntRejectTheReward"),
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
                {t("app.redemptionActions.completed")}
            </span>
        );
    }

    if (redemption.status === "canceled") {
        return (
            <span className={`redemption-status redemption-status--canceled ${className}`}>
                <XCircle size={12} />
                {t("app.redemptionActions.rejectedPointsRefunded")}
            </span>
        );
    }

    if (!redemption.manageable) {
        return (
            <span
                className={`redemption-status redemption-status--external ${className}`}
                title={t("app.redemptionActions.onlyLetsYouCompleteOrReject", { label, label2: label })}
            >
                <Info size={12} />
                {t("app.rewards.managedFrom", { platform: label })}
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
                {t("app.redemptionActions.complete")}
            </button>

            <button
                type="button"
                className="redemption-actions__button redemption-actions__button--reject"
                title={t("app.redemptionActions.rejectTheRewardAndRefundThe")}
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
                {t("app.redemptionActions.reject")}
            </button>
        </div>
    );
}
