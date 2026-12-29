// src/routes/(panel)/panel/activity-feed/page.tsx

import { formatNumber, getLocale, LOCALES, t } from "@wavyn/core/i18n";
import { Activity, Ban, Clock3, FilterX, type LucideIcon, PlayCircle, RotateCcw, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { type SimpleIcon, siKick, siTwitch, siYoutube } from "simple-icons";

import AlertsPauseToggle from "@/components/Alerts/AlertsPauseToggle";
import { ActivityFeedDays, ActivityFeedItem } from "@wavyn/core/components/Activity/ActivityFeed";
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
import { TUTORIALS } from "@/lib/tutorials";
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
const type = (eventType: StreamElementsEventType, filter: () => string): TypeInfo => ({
    get filter() {
        return filter();
    },
    icon: EVENT_TYPE_ICONS[eventType],
    color: EVENT_TYPE_COLORS[eventType]
});

const TYPES: Partial<Record<StreamElementsEventType, TypeInfo>> = {
    [StreamElementsEventType.Follow]: type(StreamElementsEventType.Follow, () => "Follows"),
    [StreamElementsEventType.Subscribe]: type(StreamElementsEventType.Subscribe, () => t("app.chatEventsSection.subscriptions")),
    [StreamElementsEventType.SubscribePrime]: type(StreamElementsEventType.SubscribePrime, () => "Prime"),
    [StreamElementsEventType.SubscribeGifted]: type(StreamElementsEventType.SubscribeGifted, () =>
        t("app.alertRegistry.giftedSubscriptions")
    ),
    [StreamElementsEventType.Raid]: type(StreamElementsEventType.Raid, () => "Raids"),
    [StreamElementsEventType.Tip]: type(StreamElementsEventType.Tip, () => t("app.activityFeed.donations")),
    [StreamElementsEventType.Cheer]: type(StreamElementsEventType.Cheer, () => "Bits"),
    // Distintos de los bits: mismo icono, color de Kick.
    [StreamElementsEventType.Kicks]: type(StreamElementsEventType.Kicks, () => "KICKs"),
    [StreamElementsEventType.Redemption]: type(StreamElementsEventType.Redemption, () => t("chatEvents.points"))
};

/** Tipos que aparecen en los filtros (referencia estable para el hook). */
const FILTER_TYPES = Object.keys(TYPES) as StreamElementsEventType[];

const FALLBACK_TYPE: TypeInfo = {
    get filter() {
        return t("app.activityFeed.other");
    },
    icon: Activity,
    color: "#a5b0c2"
};

/** Nombre del evento en cada fila (YouTube usa su propia terminología). */
function typeLabel(alert: Alert) {
    const youtube = alert.platform === Platform.YouTube;

    switch (alert.type) {
        case StreamElementsEventType.Follow:
            return youtube ? t("app.activityFeed.subscriber") : "Follow";
        case StreamElementsEventType.Subscribe:
            return youtube ? t("app.activityFeed.member") : t("userCard.subscription");
        case StreamElementsEventType.SubscribePrime:
            return "Prime";
        case StreamElementsEventType.SubscribeGifted:
            return youtube ? t("app.alertRegistry.giftedMemberships") : t("chatEvents.giftedSubs");
        case StreamElementsEventType.Raid:
            return "Raid";
        case StreamElementsEventType.Tip:
            return t("app.alertRegistry.donation");
        case StreamElementsEventType.Cheer:
            return "Bits";
        case StreamElementsEventType.Redemption:
            return t("chatEvents.points");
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
            return formatNumber(value, { style: "currency", currency });
        } catch {
            // Código de moneda desconocido: se muestra tal cual.
        }
    }

    // Símbolo pegado al importe (5€); código o texto separado (5 BTC).
    const separator = currency.length === 1 ? "" : " ";

    return `${amount}${separator}${currency}`.trim();
}

/** Cifra destacada del evento (importe, bits, espectadores...). */
function highlight(payload: Payload) {
    if (payload.redemption) return t("app.alertCard.points", { count: payload.redemption.cost });
    if (payload.amount !== undefined && payload.amount !== "") return formatAmount(payload.amount, payload.currency);
    if (payload.bits !== undefined) return t("app.alertCard.bits", { count: payload.bits });
    if (payload.kicks !== undefined) return t("app.alertCard.kicks", { count: payload.kicks });
    if (payload.viewers !== undefined) return t("app.alertCard.viewers", { count: payload.viewers });
    if (payload.count !== undefined) return `×${formatNumber(payload.count)}`;

    return null;
}

/** Información secundaria (meses, nivel). */
function details(alert: Alert, payload: Payload) {
    const parts: string[] = [];

    if (payload.redemption) parts.push(payload.redemption.rewardTitle);
    if (payload.gift) parts.push(payload.gift);

    if (payload.tier && payload.tier !== "prime" && alert.type === StreamElementsEventType.Subscribe) {
        parts.push(t("app.activityFeed.tier", { tier: payload.tier }));
    }

    if (payload.months && payload.months > 1) {
        parts.push(t("app.alertCard.months", { count: payload.months }));
    }

    return parts.join(" · ");
}

const STATUS: Partial<Record<AlertStatus, { label: string; icon: LucideIcon }>> = {
    [AlertStatus.Pending]: {
        get label() {
            return t("app.activityFeed.inQueue");
        },
        icon: Clock3
    },
    [AlertStatus.Playing]: {
        get label() {
            return t("app.activityFeed.onScreen");
        },
        icon: PlayCircle
    },
    [AlertStatus.Cancelled]: {
        get label() {
            return t("app.alertCard.canceled");
        },
        icon: Ban
    }
};

// ================================================================
// Fechas
// ================================================================

function relativeTime(timestamp: number, now: number) {
    const seconds = Math.round((timestamp - now) / 1000);
    const abs = Math.abs(seconds);
    const relativeFormat = new Intl.RelativeTimeFormat(LOCALES[getLocale()].format, { numeric: "auto", style: "long" });

    if (abs < 5) return relativeFormat.format(0, "second");
    if (abs < 60) return relativeFormat.format(seconds, "second");
    if (abs < 3600) return relativeFormat.format(Math.round(seconds / 60), "minute");
    if (abs < 86400) return relativeFormat.format(Math.round(seconds / 3600), "hour");
    if (abs < 86400 * 30) return relativeFormat.format(Math.round(seconds / 86400), "day");
    if (abs < 86400 * 365) return relativeFormat.format(Math.round(seconds / (86400 * 30)), "month");

    return relativeFormat.format(Math.round(seconds / (86400 * 365)), "year");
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
    const status = STATUS[alert.status];
    const StatusIcon = status?.icon;

    const isNew = now - alert.created_at < NEW_WINDOW;
    const amount = highlight(payload);
    const extra = details(alert, payload);
    const message = payload.message?.trim();
    const user = payload.user?.displayName || payload.user?.username || t("app.activityFeed.anonymous");

    return (
        <ActivityFeedItem
            platform={alert.platform}
            icon={type.icon}
            color={type.color}
            label={typeLabel(alert)}
            at={alert.created_at}
            isNew={isNew}
            badges={amount && <span className="activity-feed__amount">{amount}</span>}
            who={
                <>
                    <strong title={payload.user?.username}>{user}</strong>

                    {extra && <span>{extra}</span>}
                </>
            }
            meta={
                <>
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
                            title={t("app.alertCard.playAgain")}
                            aria-label={t("app.activityFeed.playSAlertAgain", { user })}
                            onClick={() => onReplay(alert)}
                        >
                            <RotateCcw size={13} />
                        </button>
                    )}
                </>
            }
            timeSuffix={isNew ? ` (${relativeTime(alert.created_at, now)})` : undefined}
            message={message}
        >
            {payload.redemption && (
                <RedemptionActions
                    platform={alert.platform}
                    redemption={payload.redemption}
                    className="activity-feed__redemption"
                />
            )}
        </ActivityFeedItem>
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

    async function replay(alert: Alert) {
        try {
            await apiRequest(`/api/alerts/${alert.id}/replay`, { method: "POST" });

            toast.success({ title: t("app.activityFeed.alertAddedToTheQueue") });
        } catch (error) {
            toast.error({
                title: t("app.alerts.couldntReplayTheAlert"),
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
                    placeholder={t("app.activityFeed.searchForAUserOrMessage")}
                    aria-label={t("app.activityFeed.searchForAUserOrMessage2")}
                    onChange={event => feed.setSearch(event.target.value)}
                />

                {feed.search && (
                    <button
                        type="button"
                        title={t("app.activityFeed.clearSearch")}
                        aria-label={t("app.activityFeed.clearSearch")}
                        onClick={() => feed.setSearch("")}
                    >
                        <X size={13} />
                    </button>
                )}
            </div>

            <div
                className="activity-feed__filters"
                role="group"
                aria-label={t("app.activityFeed.filterByPlatform")}
            >
                {Object.values(Platform).map(platform => (
                    <ToggleChip
                        key={platform}
                        active={!filters.hiddenPlatforms.includes(platform)}
                        title={
                            filters.hiddenPlatforms.includes(platform)
                                ? t("app.activityFeed.show", { value: PLATFORM_LABELS[platform] })
                                : t("app.activityFeed.hide", { value: PLATFORM_LABELS[platform] })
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
                        title={t("app.activityFeed.showEverythingAgain")}
                        onClick={feed.clearFilters}
                    >
                        <FilterX size={13} />
                        <span>{t("app.activityFeed.clear")}</span>
                    </button>
                )}
            </div>

            <div
                className="activity-feed__filters activity-feed__filters--types"
                role="group"
                aria-label={t("app.activityFeed.filterByEventType")}
            >
                {(Object.entries(TYPES) as [StreamElementsEventType, TypeInfo][]).map(([type, info]) => {
                    const Icon = info.icon;

                    return (
                        <ToggleChip
                            key={type}
                            active={!filters.hiddenTypes.includes(type)}
                            title={
                                filters.hiddenTypes.includes(type)
                                    ? t("app.activityFeed.show2", { name: info.filter.toLowerCase() })
                                    : t("app.activityFeed.hide2", { name: info.filter.toLowerCase() })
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
            title={t("app.getMetadata.activityFeed")}
            className="activity-feed"
            tutorial={TUTORIALS.activity}
            toolbar={toolbar}
            actions={
                <>
                    <span className="panel-pill">{t("app.activityFeed.events", { count: feed.total })}</span>

                    <AlertsPauseToggle />
                </>
            }
        >
            {feed.loading ? (
                <SkeletonList count={8} />
            ) : feed.error && feed.items.length === 0 ? (
                <p className="panel-empty">{t("app.activityFeed.couldntLoadTheActivityFeed")}</p>
            ) : feed.items.length === 0 ? (
                <div className="activity-feed__empty">
                    <Activity size={22} />
                    <span>
                        {hasFilters ? t("app.activityFeed.noEventMatchesTheFilters") : t("app.activityFeed.thereIsNoActivityYet")}
                    </span>

                    {hasFilters && (
                        <button
                            type="button"
                            className="panel-button"
                            onClick={feed.clearFilters}
                        >
                            <FilterX size={14} />
                            {t("app.activityFeed.clearFilters")}
                        </button>
                    )}
                </div>
            ) : (
                <>
                    <ActivityFeedDays
                        items={feed.items}
                        timeOf={alert => alert.created_at}
                        now={now}
                        render={alert => (
                            <FeedItem
                                key={alert.id}
                                alert={alert}
                                now={now}
                                onReplay={item => void replay(item)}
                            />
                        )}
                    />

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
