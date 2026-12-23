// src/routes/(panel)/panel/activity-feed/page.tsx

import { Activity, Ban, Clock3, FilterX, type LucideIcon, PlayCircle, RotateCcw, Search, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { type SimpleIcon, siKick, siTwitch, siYoutube } from "simple-icons";

import AlertsPauseToggle from "@/components/Alerts/AlertsPauseToggle";
import SimpleIconComponent from "@wavyn/core/components/Icons/SimpleIconComponent";
import PanelPage from "@/components/Panel/PanelPage";
import RedemptionActions from "@/components/Redemptions/RedemptionActions";
import Pagination from "@wavyn/core/components/ui/Pagination";
import { SkeletonList } from "@wavyn/core/components/ui/Skeleton";

import { useToast } from "@wavyn/core/toast/ToastContext";
import useActivityFeed from "@/hooks/useActivityFeed";
import { EVENT_TYPE_COLORS, EVENT_TYPE_ICONS } from "@/lib/eventIcons";
import { apiRequest } from "@wavyn/core/lib/api";

import StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import type { Alert } from "@/shared/models/Alert";
import AlertStatus from "@/shared/models/AlertStatus";
import type { RedemptionInfo } from "@/shared/models/Redemption";
import type { UserData } from "@/shared/models/UserData";
import { PLATFORM_LABELS, Platform } from "@wavyn/core/shared/Platform";

// ================================================================
// Datos de presentación
// ================================================================

const NEW_WINDOW = 24 * 60 * 60 * 1000;

const PLATFORM_ICONS: Record<Platform, { icon: SimpleIcon; color: string }> = {
    [Platform.Twitch]: { icon: siTwitch, color: `#${siTwitch.hex}` },
    [Platform.Kick]: { icon: siKick, color: `#${siKick.hex}` },
    [Platform.YouTube]: { icon: siYoutube, color: `#${siYoutube.hex}` }
};

interface TypeInfo {
    /** Nombre en los filtros. */
    filter: string;
    icon: LucideIcon;
    color: string;
}

// Iconos y colores: los mismos en todo el proyecto (src/lib/eventIcons.ts).
const type = (eventType: StreamElementsEventType, filter: string): TypeInfo => ({
    filter,
    icon: EVENT_TYPE_ICONS[eventType],
    color: EVENT_TYPE_COLORS[eventType]
});

const TYPES: Partial<Record<StreamElementsEventType, TypeInfo>> = {
    [StreamElementsEventType.Follow]: type(StreamElementsEventType.Follow, "Follows"),
    [StreamElementsEventType.Subscribe]: type(StreamElementsEventType.Subscribe, "Suscripciones"),
    [StreamElementsEventType.SubscribePrime]: type(StreamElementsEventType.SubscribePrime, "Prime"),
    [StreamElementsEventType.SubscribeGifted]: type(StreamElementsEventType.SubscribeGifted, "Suscripciones regaladas"),
    [StreamElementsEventType.Raid]: type(StreamElementsEventType.Raid, "Raids"),
    [StreamElementsEventType.Tip]: type(StreamElementsEventType.Tip, "Donaciones"),
    [StreamElementsEventType.Cheer]: type(StreamElementsEventType.Cheer, "Bits"),
    // Distintos de los bits: mismo icono, color de Kick.
    [StreamElementsEventType.Kicks]: type(StreamElementsEventType.Kicks, "KICKs"),
    [StreamElementsEventType.Redemption]: type(StreamElementsEventType.Redemption, "Puntos")
};

/** Tipos que aparecen en los filtros (referencia estable para el hook). */
const FILTER_TYPES = Object.keys(TYPES) as StreamElementsEventType[];

const FALLBACK_TYPE: TypeInfo = { filter: "Otros", icon: Activity, color: "#a5b0c2" };

/** Nombre del evento en cada fila (YouTube usa su propia terminología). */
function typeLabel(alert: Alert) {
    const youtube = alert.platform === Platform.YouTube;

    switch (alert.type) {
        case StreamElementsEventType.Follow:
            return youtube ? "Suscriptor" : "Follow";
        case StreamElementsEventType.Subscribe:
            return youtube ? "Miembro" : "Suscripción";
        case StreamElementsEventType.SubscribePrime:
            return "Prime";
        case StreamElementsEventType.SubscribeGifted:
            return youtube ? "Membresías regaladas" : "Subs regaladas";
        case StreamElementsEventType.Raid:
            return "Raid";
        case StreamElementsEventType.Tip:
            return "Donación";
        case StreamElementsEventType.Cheer:
            return "Bits";
        case StreamElementsEventType.Redemption:
            return "Puntos";
        case StreamElementsEventType.Kicks:
            return "KICKs";
        default:
            return alert.type;
    }
}

interface Payload {
    user?: UserData;
    months?: number;
    tier?: string;
    viewers?: number;
    amount?: number | string;
    currency?: string;
    bits?: number;
    count?: number;
    message?: string;
    /** Canjes de recompensas. */
    redemption?: RedemptionInfo;
    /** KICKs de Kick y el regalo enviado. */
    kicks?: number;
    gift?: string;
}

function formatAmount(amount: number | string, currency = "") {
    const value = Number(amount);

    if (Number.isFinite(value) && /^[A-Z]{3}$/.test(currency)) {
        try {
            return new Intl.NumberFormat("es-ES", { style: "currency", currency }).format(value);
        } catch {
            // Código de moneda desconocido: se muestra tal cual.
        }
    }

    // Símbolo pegado al importe (5€); código o texto separado (5 BTC).
    const separator = currency.length === 1 ? "" : " ";

    return `${amount}${separator}${currency}`.trim();
}

const plural = (count: number, one: string, many: string) => `${count.toLocaleString("es-ES")} ${count === 1 ? one : many}`;

/** Cifra destacada del evento (importe, bits, espectadores...). */
function highlight(payload: Payload) {
    if (payload.redemption) return plural(payload.redemption.cost, "punto", "puntos");
    if (payload.amount !== undefined && payload.amount !== "") return formatAmount(payload.amount, payload.currency);
    if (payload.bits !== undefined) return plural(payload.bits, "bit", "bits");
    if (payload.kicks !== undefined) return plural(payload.kicks, "KICK", "KICKs");
    if (payload.viewers !== undefined) return plural(payload.viewers, "espectador", "espectadores");
    if (payload.count !== undefined) return `×${payload.count.toLocaleString("es-ES")}`;

    return null;
}

/** Información secundaria (meses, nivel). */
function details(alert: Alert, payload: Payload) {
    const parts: string[] = [];

    if (payload.redemption) parts.push(payload.redemption.rewardTitle);
    if (payload.gift) parts.push(payload.gift);

    if (payload.tier && payload.tier !== "prime" && alert.type === StreamElementsEventType.Subscribe) {
        parts.push(`Nivel ${payload.tier}`);
    }

    if (payload.months && payload.months > 1) {
        parts.push(plural(payload.months, "mes", "meses"));
    }

    return parts.join(" · ");
}

const STATUS: Partial<Record<AlertStatus, { label: string; icon: LucideIcon }>> = {
    [AlertStatus.Pending]: { label: "En cola", icon: Clock3 },
    [AlertStatus.Playing]: { label: "En pantalla", icon: PlayCircle },
    [AlertStatus.Cancelled]: { label: "Cancelada", icon: Ban }
};

// ================================================================
// Fechas
// ================================================================

const relativeFormat = new Intl.RelativeTimeFormat("es", { numeric: "auto", style: "long" });

const fullFormat = new Intl.DateTimeFormat("es-ES", { dateStyle: "full", timeStyle: "medium" });
const timeFormat = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit" });
const dayFormat = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

function relativeTime(timestamp: number, now: number) {
    const seconds = Math.round((timestamp - now) / 1000);
    const abs = Math.abs(seconds);

    if (abs < 5) return "ahora";
    if (abs < 60) return relativeFormat.format(seconds, "second");
    if (abs < 3600) return relativeFormat.format(Math.round(seconds / 60), "minute");
    if (abs < 86400) return relativeFormat.format(Math.round(seconds / 3600), "hour");
    if (abs < 86400 * 30) return relativeFormat.format(Math.round(seconds / 86400), "day");
    if (abs < 86400 * 365) return relativeFormat.format(Math.round(seconds / (86400 * 30)), "month");

    return relativeFormat.format(Math.round(seconds / (86400 * 365)), "year");
}

function dayKey(timestamp: number) {
    const date = new Date(timestamp);

    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function dayLabel(timestamp: number, now: number) {
    if (dayKey(timestamp) === dayKey(now)) return "Hoy";
    if (dayKey(timestamp) === dayKey(now - 86400000)) return "Ayer";

    const label = dayFormat.format(new Date(timestamp));

    return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Hora actual, actualizada cada segundo para refrescar los tiempos relativos (incluidos los segundos). */
function useNow() {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), 1000);

        return () => clearInterval(interval);
    }, []);

    return now;
}

// ================================================================
// Componentes
// ================================================================

function FeedItem({ alert, now, onReplay }: Readonly<{ alert: Alert; now: number; onReplay(alert: Alert): void }>) {
    const payload = (alert.payload ?? {}) as Payload;

    const type = TYPES[alert.type] ?? FALLBACK_TYPE;
    const TypeIcon = type.icon;
    const platform = PLATFORM_ICONS[alert.platform];
    const status = STATUS[alert.status];
    const StatusIcon = status?.icon;

    const isNew = now - alert.created_at < NEW_WINDOW;
    const amount = highlight(payload);
    const extra = details(alert, payload);
    const message = payload.message?.trim();
    const user = payload.user?.displayName || payload.user?.username || "Anónimo";

    return (
        <li
            className={`activity-feed__item ${isNew ? "activity-feed__item--new" : ""}`}
            style={{ "--event-color": type.color } as React.CSSProperties}
        >
            <div className="activity-feed__row">
                <span
                    className="activity-feed__platform"
                    title={PLATFORM_LABELS[alert.platform] ?? alert.platform}
                >
                    {platform ? (
                        <SimpleIconComponent
                            icon={platform.icon}
                            color={platform.color}
                            size={14}
                        />
                    ) : (
                        <Activity size={14} />
                    )}
                </span>

                <div className="activity-feed__badges">
                    {isNew && <span className="activity-feed__new">Nuevo</span>}

                    <span className="activity-feed__type">
                        <TypeIcon size={12} />
                        {typeLabel(alert)}
                    </span>

                    {amount && <span className="activity-feed__amount">{amount}</span>}
                </div>

                <div className="activity-feed__who">
                    <strong title={payload.user?.username}>{user}</strong>

                    {extra && <span>{extra}</span>}
                </div>

                <div className="activity-feed__meta">
                    {status && StatusIcon && (
                        <span className={`activity-feed__status activity-feed__status--${alert.status}`}>
                            <StatusIcon size={11} />
                            {status.label}
                        </span>
                    )}

                    {alert.status === AlertStatus.Completed && (
                        <button
                            type="button"
                            className="activity-feed__replay"
                            title="Volver a reproducir"
                            aria-label={`Volver a reproducir la alerta de ${user}`}
                            onClick={() => onReplay(alert)}
                        >
                            <RotateCcw size={13} />
                        </button>
                    )}

                    <time
                        dateTime={new Date(alert.created_at).toISOString()}
                        title={fullFormat.format(new Date(alert.created_at))}
                    >
                        {timeFormat.format(new Date(alert.created_at))}
                        {isNew && ` (${relativeTime(alert.created_at, now)})`}
                    </time>
                </div>
            </div>

            {message && <p className="activity-feed__message">{message}</p>}

            {payload.redemption && (
                <RedemptionActions
                    platform={alert.platform}
                    redemption={payload.redemption}
                    className="activity-feed__redemption"
                />
            )}
        </li>
    );
}

function ToggleChip({
    active,
    title,
    onClick,
    children
}: Readonly<{ active: boolean; title?: string; onClick(): void; children: React.ReactNode }>) {
    return (
        <button
            type="button"
            className={`activity-feed__chip ${active ? "activity-feed__chip--active" : ""}`}
            aria-pressed={active}
            title={title}
            onClick={onClick}
        >
            {children}
        </button>
    );
}

function toggle<T>(list: T[], value: T) {
    return list.includes(value) ? list.filter(item => item !== value) : [...list, value];
}

export default function ActivityFeedPanel() {
    const toast = useToast();
    const now = useNow();

    const feed = useActivityFeed(FILTER_TYPES);
    const { filters } = feed;

    const hasFilters = filters.hiddenPlatforms.length > 0 || filters.hiddenTypes.length > 0 || feed.search.trim() !== "";

    // Agrupa los eventos por día manteniendo el orden (más recientes primero).
    const groups = useMemo(() => {
        const result: { key: string; label: string; items: Alert[] }[] = [];

        for (const alert of feed.items) {
            const key = dayKey(alert.created_at);
            const last = result.at(-1);

            if (last?.key === key) {
                last.items.push(alert);
            } else {
                result.push({ key, label: dayLabel(alert.created_at, now), items: [alert] });
            }
        }

        return result;
    }, [feed.items, now]);

    async function replay(alert: Alert) {
        try {
            await apiRequest(`/api/alerts/${alert.id}/replay`, { method: "POST" });

            toast.success({ title: "Alerta añadida a la cola" });
        } catch (error) {
            toast.error({
                title: "No se pudo repetir la alerta",
                message: error instanceof Error ? error.message : undefined
            });
        }
    }

    const toolbar = (
        <div className="activity-feed__toolbar">
            <div className="activity-feed__search panel-input-clearable">
                <Search size={14} />

                <input
                    className="panel-input panel-text"
                    type="search"
                    value={feed.search}
                    placeholder="Buscar usuario o mensaje..."
                    aria-label="Buscar usuario o mensaje"
                    onChange={event => feed.setSearch(event.target.value)}
                />

                {feed.search && (
                    <button
                        type="button"
                        title="Borrar búsqueda"
                        aria-label="Borrar búsqueda"
                        onClick={() => feed.setSearch("")}
                    >
                        <X size={13} />
                    </button>
                )}
            </div>

            <div
                className="activity-feed__filters"
                role="group"
                aria-label="Filtrar por plataforma"
            >
                {Object.values(Platform).map(platform => (
                    <ToggleChip
                        key={platform}
                        active={!filters.hiddenPlatforms.includes(platform)}
                        title={
                            filters.hiddenPlatforms.includes(platform)
                                ? `Mostrar ${PLATFORM_LABELS[platform]}`
                                : `Ocultar ${PLATFORM_LABELS[platform]}`
                        }
                        onClick={() =>
                            feed.setFilters(current => ({
                                ...current,
                                hiddenPlatforms: toggle(current.hiddenPlatforms, platform)
                            }))
                        }
                    >
                        <SimpleIconComponent
                            icon={PLATFORM_ICONS[platform].icon}
                            color="currentColor"
                            size={12}
                        />
                        <span>{PLATFORM_LABELS[platform]}</span>
                    </ToggleChip>
                ))}

                {hasFilters && (
                    <button
                        type="button"
                        className="activity-feed__clear"
                        title="Volver a mostrar todo"
                        onClick={feed.clearFilters}
                    >
                        <FilterX size={13} />
                        <span>Limpiar</span>
                    </button>
                )}
            </div>

            <div
                className="activity-feed__filters activity-feed__filters--types"
                role="group"
                aria-label="Filtrar por tipo de evento"
            >
                {(Object.entries(TYPES) as [StreamElementsEventType, TypeInfo][]).map(([type, info]) => {
                    const Icon = info.icon;

                    return (
                        <ToggleChip
                            key={type}
                            active={!filters.hiddenTypes.includes(type)}
                            title={
                                filters.hiddenTypes.includes(type)
                                    ? `Mostrar ${info.filter.toLowerCase()}`
                                    : `Ocultar ${info.filter.toLowerCase()}`
                            }
                            onClick={() =>
                                feed.setFilters(current => ({ ...current, hiddenTypes: toggle(current.hiddenTypes, type) }))
                            }
                        >
                            <span
                                className="activity-feed__chip-icon"
                                style={{ color: info.color }}
                            >
                                <Icon size={12} />
                            </span>
                            {info.filter}
                            <span className="activity-feed__chip-count">{feed.typeCounts[type] ?? 0}</span>
                        </ToggleChip>
                    );
                })}
            </div>
        </div>
    );

    return (
        <PanelPage
            icon={Activity}
            title="Feed de actividad"
            className="activity-feed"
            toolbar={toolbar}
            actions={
                <>
                    <span className="panel-pill">{feed.total.toLocaleString("es-ES")} eventos</span>

                    <AlertsPauseToggle />
                </>
            }
        >
            {feed.loading ? (
                <SkeletonList count={8} />
            ) : feed.error && feed.items.length === 0 ? (
                <p className="panel-empty">No se pudo cargar el feed de actividad.</p>
            ) : feed.items.length === 0 ? (
                <div className="activity-feed__empty">
                    <Activity size={22} />
                    <span>{hasFilters ? "Ningún evento coincide con los filtros." : "Todavía no hay actividad."}</span>

                    {hasFilters && (
                        <button
                            type="button"
                            className="panel-button"
                            onClick={feed.clearFilters}
                        >
                            <FilterX size={14} />
                            Quitar filtros
                        </button>
                    )}
                </div>
            ) : (
                <>
                    {groups.map(group => (
                        <Fragment key={group.key}>
                            <h2 className="activity-feed__day">
                                <span>{group.label}</span>
                            </h2>

                            <ul className="activity-feed__list">
                                {group.items.map(alert => (
                                    <FeedItem
                                        key={alert.id}
                                        alert={alert}
                                        now={now}
                                        onReplay={item => void replay(item)}
                                    />
                                ))}
                            </ul>
                        </Fragment>
                    ))}

                    {feed.totalPages > 1 && (
                        <div className="activity-feed__pagination">
                            <Pagination
                                page={feed.page}
                                totalPages={feed.totalPages}
                                onChange={page => {
                                    feed.setPage(page);
                                    document.querySelector(".activity-feed .panel__body")?.scrollTo({ top: 0 });
                                }}
                            />
                        </div>
                    )}
                </>
            )}
        </PanelPage>
    );
}
