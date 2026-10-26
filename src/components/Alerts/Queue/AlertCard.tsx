// src/components/Alerts/Queue/AlertCard.tsx

import {
    Ban,
    CheckCircle2,
    CircleEuro,
    Clock3,
    Crown,
    Gift,
    Heart,
    PlayCircle,
    Rocket,
    RotateCcw,
    Sparkles,
    Star,
    Trash2,
    User,
    Users
} from "lucide-react";

import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";
import { siKick, siTwitch, siYoutube } from "simple-icons";

import type { Alert } from "@/shared/models/Alert";
import AlertStatus from "@/shared/models/AlertStatus";
import type { UserData } from "@/shared/models/UserData";
import { Platform } from "@/shared/platform/Platform";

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

    function getTypeData() {
        switch (alertKey) {
            case "twitch.follow":
            case "kick.follow":
                return {
                    icon: <Heart size={18} />,
                    title: "Nuevo follow"
                };

            case "twitch.subscribe":
            case "kick.subscribe":
                return {
                    icon: <Star size={18} />,
                    title: "Suscripción"
                };

            case "twitch.subscribe-gifted":
            case "kick.subscribe-gifted":
                return {
                    icon: <Gift size={18} />,
                    title: "Suscripción regalada"
                };

            case "twitch.subscribe-prime":
                return {
                    icon: <Crown size={18} />,
                    title: "Suscripción Prime"
                };

            case "twitch.raid":
                return {
                    icon: <Users size={18} />,
                    title: "Raid"
                };

            case "twitch.tip":
            case "kick.tip":
            case "youtube.tip":
                return {
                    icon: <CircleEuro size={18} />,
                    title: "Donación"
                };

            case "twitch.cheer":
                return {
                    icon: <Sparkles size={18} />,
                    title: "Cheer"
                };

            case "youtube.follow":
                return {
                    icon: <Heart size={18} />,
                    title: "Nuevo suscriptor"
                };

            case "youtube.subscribe":
                return {
                    icon: <Star size={18} />,
                    title: "Membresía"
                };

            case "youtube.subscribe-gifted":
                return {
                    icon: <Gift size={18} />,
                    title: "Membresía regalada"
                };

            default:
                return {
                    icon: <Rocket size={18} />,
                    title: alert.type
                };
        }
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
