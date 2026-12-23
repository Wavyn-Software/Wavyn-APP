// src/components/Alerts/Queue/AlertCard.tsx

import {
    Ban,
    CheckCircle2,
    Clock3,
    PlayCircle,
    RotateCcw,
    Trash2,
    User
} from "lucide-react";

import SimpleIconComponent from "@wavyn/core/components/Icons/SimpleIconComponent";
import { eventTypeColor, eventTypeIcon } from "@/lib/eventIcons";
import StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import { siKick, siTwitch, siYoutube } from "simple-icons";

import type { Alert } from "@/shared/models/Alert";
import AlertStatus from "@/shared/models/AlertStatus";
import type { UserData } from "@/shared/models/UserData";
import { Platform } from "@wavyn/core/shared/Platform";

interface Props {
    alert: Alert;

    onReplay?(alert: Alert): void;

    onCancel?(alert: Alert): void;
}

interface AlertPayload {
    user?: UserData;
    months?: number;
    tier?: string;
    viewers?: number;
    amount?: string;
    currency?: string;
    bits?: number;
    count?: number;
}

function getPlatformData(platform: Platform) {
    switch (platform) {
        case Platform.Twitch:
            return { label: "Twitch", icon: siTwitch };

        case Platform.Kick:
            return { label: "Kick", icon: siKick };

        case Platform.YouTube:
            return { label: "YouTube", icon: siYoutube };

        default:
            return { label: platform, icon: undefined };
    }
}

export default function AlertCard({ alert, onReplay, onCancel }: Readonly<Props>) {
    const payload = alert.payload as AlertPayload;

    const alertKey = `${alert.platform}.${alert.type}`;

    /** Título del tipo de alerta (YouTube usa su propia terminología); el icono es el de todo el proyecto. */
    function getTypeTitle() {
        switch (alertKey) {
            case "youtube.follow":
                return "Nuevo suscriptor";
            case "youtube.subscribe":
                return "Membresía";
            case "youtube.subscribe-gifted":
                return "Membresía regalada";
        }

        switch (alert.type) {
            case StreamElementsEventType.Follow:
                return "Nuevo follow";
            case StreamElementsEventType.Subscribe:
                return "Suscripción";
            case StreamElementsEventType.SubscribeGifted:
                return "Suscripción regalada";
            case StreamElementsEventType.SubscribePrime:
                return "Suscripción Prime";
            case StreamElementsEventType.Raid:
                return "Raid";
            case StreamElementsEventType.Tip:
                return "Donación";
            case StreamElementsEventType.Cheer:
                return "Cheer";
            case StreamElementsEventType.Kicks:
                return "KICKs";
            case StreamElementsEventType.Redemption:
                return "Puntos";
            default:
                return alert.type;
        }
    }

    function getTypeData() {
        const Icon = eventTypeIcon(alert.type);

        return {
            icon: (
                <Icon
                    size={18}
                    style={{ color: eventTypeColor(alert.type) }}
                />
            ),
            title: getTypeTitle()
        };
    }
    function getStatusData() {
        switch (alert.status) {
            case AlertStatus.Pending:
                return {
                    icon: <Clock3 size={12} />,
                    label: "Pendiente",
                    className: "pending"
                };

            case AlertStatus.Playing:
                return {
                    icon: <PlayCircle size={12} />,
                    label: "Reproduciendo",
                    className: "playing"
                };

            case AlertStatus.Completed:
                return {
                    icon: <CheckCircle2 size={12} />,
                    label: "Completada",
                    className: "completed"
                };

            case AlertStatus.Cancelled:
                return {
                    icon: <Ban size={12} />,
                    label: "Cancelada",
                    className: "cancelled"
                };
        }
    }

    function getDetails() {
        const details: string[] = [];

        if (payload.months) {
            details.push(`${payload.months} ${payload.months === 1 ? "mes" : "meses"}`);
        }

        if (payload.tier) {
            payload.tier === "prime" ? details.push("Prime") : details.push(`Tier ${payload.tier}`);
        }

        if (payload.viewers !== undefined) {
            details.push(`${payload.viewers} espectadores`);
        }

        if (payload.amount) {
            details.push(`${payload.amount} ${payload.currency}`);
        }

        if (payload.bits !== undefined) {
            details.push(`${payload.bits} bits`);
        }

        if (payload.count !== undefined) {
            details.push(`${payload.count} ${payload.count === 1 ? "suscripción" : "suscripciones"} regaladas`);
        }

        return details;
    }

    function formatTime(timestamp: number) {
        return new Intl.DateTimeFormat("es-ES", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        }).format(new Date(timestamp));
    }

    const typeData = getTypeData();
    const statusData = getStatusData();
    const details = getDetails();

    const platformData = getPlatformData(alert.platform);

    return (
        <article className={`alert-card alert-card--${statusData.className}`}>
            <div className="alert-card-icon">{typeData.icon}</div>

            <div className="alert-card-content">
                <div className="alert-card-header">
                    <strong>{typeData.title}</strong>

                    <time dateTime={new Date(alert.created_at).toISOString()}>{formatTime(alert.created_at)}</time>
                </div>

                {payload.user && (
                    <div className="alert-card-user">
                        <User size={12} />

                        <span>{payload.user.displayName}</span>
                    </div>
                )}

                {details.length > 0 && (
                    <div className="alert-card-details">
                        {details.map(detail => (
                            <span
                                key={detail}
                                className="alert-card-detail"
                            >
                                {detail}
                            </span>
                        ))}
                    </div>
                )}

                <div className="alert-card-footer">
                    <div className="alert-card-source">
                        <span className="alert-card-platform">
                            {platformData.icon && (
                                <SimpleIconComponent
                                    icon={platformData.icon}
                                    size={12}
                                />
                            )}

                            <span>{platformData.label}</span>
                        </span>

                        <span className="alert-card-provider">{alert.provider}</span>
                    </div>

                    <div className="alert-card-actions">
                        <span className={`alert-card-status alert-card-status--${statusData.className}`}>
                            {statusData.icon}

                            {statusData.label}
                        </span>

                        {alert.status === AlertStatus.Pending && onCancel && (
                            <button
                                type="button"
                                className="alert-card-cancel"
                                title="Quitar de pendientes"
                                aria-label="Quitar alerta de pendientes"
                                onClick={() => onCancel(alert)}
                            >
                                <Trash2 size={13} />
                            </button>
                        )}

                        {alert.status === AlertStatus.Completed && onReplay && (
                            <button
                                type="button"
                                className="alert-card-replay"
                                title="Volver a reproducir"
                                aria-label="Volver a reproducir alerta"
                                onClick={() => onReplay(alert)}
                            >
                                <RotateCcw size={13} />
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </article>
    );
}
