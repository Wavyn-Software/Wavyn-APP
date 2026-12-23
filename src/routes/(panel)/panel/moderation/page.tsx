// src/routes/(panel)/panel/moderation/page.tsx

import { ShieldCheck, ShieldOff, UserCheck } from "lucide-react";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type SimpleIcon, siKick, siTwitch, siYoutube } from "simple-icons";

import SimpleIconComponent from "@wavyn/core/components/Icons/SimpleIconComponent";
import ReconnectButton from "@/components/Layout/ReconnectButton";
import BlockedTermsSection from "@wavyn/core/components/Moderation/BlockedTermsSection";
import UnbanRequestsSection from "@wavyn/core/components/Moderation/UnbanRequestsSection";
import HeaderToggle from "@wavyn/core/components/Panel/HeaderToggle";
import PanelPage from "@/components/Panel/PanelPage";
import Pagination from "@wavyn/core/components/ui/Pagination";
import { SkeletonList } from "@wavyn/core/components/ui/Skeleton";

import useEvent from "@/core/events/useEvent";
import useApplicationStatus from "@/hooks/useApplicationStatus";
import { apiRequest } from "@wavyn/core/lib/api";
import { kickPopoutChat, kickSlug } from "@/lib/kickLinks";
import openExternal from "@/lib/openExternal";
import { describeAction } from "@/lib/chat/moderationLog";

import type { ModerationLogEntry, ModerationLogKind, ModerationLogPage } from "@/shared/models/ModerationLogEntry";
import { PLATFORM_LABELS, Platform } from "@wavyn/core/shared/Platform";
import { MessageType } from "@/shared/socket/MessageType";

const PAGE_SIZE = 25;

const PLATFORM_ICONS: Record<Platform, { icon: SimpleIcon; color: string }> = {
    [Platform.Twitch]: { icon: siTwitch, color: `#${siTwitch.hex}` },
    [Platform.Kick]: { icon: siKick, color: `#${siKick.hex}` },
    [Platform.YouTube]: { icon: siYoutube, color: `#${siYoutube.hex}` }
};

const KINDS: { kind: ModerationLogKind; label: string }[] = [
    { kind: "all", label: "Todo" },
    { kind: "sanctions", label: "Sanciones" },
    { kind: "messages", label: "Mensajes" },
    { kind: "modes", label: "Modos del chat" }
];

const timeFormat = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit" });
const fullFormat = new Intl.DateTimeFormat("es-ES", { dateStyle: "full", timeStyle: "medium" });
const dayFormat = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

function dayKey(timestamp: number) {
    const date = new Date(timestamp);

    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function dayLabel(timestamp: number) {
    const now = Date.now();

    if (dayKey(timestamp) === dayKey(now)) return "Hoy";
    if (dayKey(timestamp) === dayKey(now - 86_400_000)) return "Ayer";

    const label = dayFormat.format(new Date(timestamp));

    return label.charAt(0).toUpperCase() + label.slice(1);
}

function LogItem({ entry }: Readonly<{ entry: ModerationLogEntry }>) {
    const { icon: Icon, color, label } = describeAction(entry);
    const platform = PLATFORM_ICONS[entry.platform];
    const date = new Date(entry.at);

    // Lo que no es de un usuario (los modos, el modo escudo, vaciar el chat) es de todo el chat.
    const who = entry.userId ? entry.userName || "Usuario desconocido" : "Todo el chat";

    return (
        <li
            className="activity-feed__item"
            style={{ "--event-color": color } as React.CSSProperties}
        >
            <div className="activity-feed__row">
                <span
                    className="activity-feed__platform"
                    title={PLATFORM_LABELS[entry.platform] ?? entry.platform}
                >
                    {platform && (
                        <SimpleIconComponent
                            icon={platform.icon}
                            color={platform.color}
                            size={14}
                        />
                    )}
                </span>

                <div className="activity-feed__badges">
                    <span className="activity-feed__type">
                        <Icon size={12} />
                        {label}
                    </span>
                </div>

                <div className="activity-feed__who">
                    <strong>{who}</strong>

                    {entry.moderator && <span>por {entry.moderator}</span>}
                </div>

                <div className="activity-feed__meta">
                    <time
                        dateTime={date.toISOString()}
                        title={fullFormat.format(date)}
                    >
                        {timeFormat.format(date)}
                    </time>
                </div>
            </div>

            {entry.detail && <p className="activity-feed__message">{entry.detail}</p>}
        </li>
    );
}

/** Quién ha hecho qué en el canal: sanciones, mensajes borrados, AutoMod, modos del chat y modo escudo. */
export default function ModerationPanel() {
    const { status } = useApplicationStatus();
    const twitchConnected = Boolean(status?.streamElements.twitch.widgetModeration?.connected);
    const kickLink = kickPopoutChat(kickSlug(status));
    /** Lo que está abierto sobre el historial: las solicitudes de desbaneo o los términos bloqueados. */
    const [tool, setTool] = useState<"unban" | "terms" | null>(null);
    const toggleTool = (value: "unban" | "terms") => setTool(current => (current === value ? null : value));

    const [kind, setKind] = useState<ModerationLogKind>("all");
    const [platform, setPlatform] = useState<Platform | null>(null);
    const [page, setPage] = useState(1);

    const [data, setData] = useState<ModerationLogPage | null>(null);
    const [error, setError] = useState(false);

    // Evita que una respuesta lenta sobrescriba otra más reciente.
    const requestId = useRef(0);

    const load = useCallback(async () => {
        const id = ++requestId.current;
        const params = new URLSearchParams({ kind, page: String(page), pageSize: String(PAGE_SIZE) });
        if (platform) params.set("platform", platform);

        try {
            const result = await apiRequest<ModerationLogPage>(`/api/moderation-log?${params}`);

            if (id === requestId.current) {
                setData(result);
                setError(false);
            }
        } catch (loadError) {
            console.error("[Moderación] Error cargando el historial:", loadError);
            if (id === requestId.current) setError(true);
        }
    }, [kind, platform, page]);

    useEffect(() => {
        void load();
    }, [load]);

    // Una acción nueva: se vuelve a leer la página que se está viendo.
    useEvent(MessageType.ModerationLogUpdated, () => void load());

    const groups = useMemo(() => {
        const result: { key: string; label: string; items: ModerationLogEntry[] }[] = [];

        for (const entry of data?.items ?? []) {
            const key = dayKey(entry.at);
            const last = result.at(-1);

            if (last?.key === key) last.items.push(entry);
            else result.push({ key, label: dayLabel(entry.at), items: [entry] });
        }

        return result;
    }, [data]);

    function filter(change: () => void) {
        change();
        setPage(1);
    }

    const toolbar = (
        <div className="activity-feed__toolbar">
            <div
                className="activity-feed__filters"
                role="group"
                aria-label="Filtrar por plataforma"
            >
                <button
                    type="button"
                    className={`activity-feed__chip ${platform === null ? "activity-feed__chip--active" : ""}`}
                    aria-pressed={platform === null}
                    onClick={() => filter(() => setPlatform(null))}
                >
                    Todas
                </button>

                {Object.values(Platform).map(value => (
                    <button
                        key={value}
                        type="button"
                        className={`activity-feed__chip ${platform === value ? "activity-feed__chip--active" : ""}`}
                        aria-pressed={platform === value}
                        onClick={() => filter(() => setPlatform(value))}
                    >
                        <SimpleIconComponent
                            icon={PLATFORM_ICONS[value].icon}
                            color="currentColor"
                            size={12}
                        />
                        <span>{PLATFORM_LABELS[value]}</span>
                    </button>
                ))}
            </div>

            <div
                className="activity-feed__filters activity-feed__filters--types"
                role="group"
                aria-label="Filtrar por tipo de acción"
            >
                {KINDS.map(option => (
                    <button
                        key={option.kind}
                        type="button"
                        className={`activity-feed__chip ${kind === option.kind ? "activity-feed__chip--active" : ""}`}
                        aria-pressed={kind === option.kind}
                        onClick={() => filter(() => setKind(option.kind))}
                    >
                        {option.label}
                    </button>
                ))}
            </div>
        </div>
    );

    return (
        <PanelPage
            icon={ShieldCheck}
            title="Moderación"
            className="activity-feed moderation-log"
            toolbar={toolbar}
            actions={
                <>
                    {twitchConnected && (
                        <>
                            <HeaderToggle
                                active={tool === "unban"}
                                activeLabel="Desbaneos"
                                inactiveLabel="Desbaneos"
                                activeIcon={UserCheck}
                                inactiveIcon={UserCheck}
                                title="Solicitudes de desbaneo de Twitch"
                                onToggle={() => toggleTool("unban")}
                            />
                            <HeaderToggle
                                active={tool === "terms"}
                                activeLabel="Términos bloqueados"
                                inactiveLabel="Términos bloqueados"
                                activeIcon={ShieldOff}
                                inactiveIcon={ShieldOff}
                                title="Términos bloqueados del chat de Twitch"
                                onToggle={() => toggleTool("terms")}
                            />
                        </>
                    )}
                    {data && <span className="panel-pill">{data.total.toLocaleString("es-ES")} acciones</span>}
                </>
            }
        >
            {tool && (
                <div className="moderation-tools">
                    {tool === "unban" ? (
                        <UnbanRequestsSection
                            kickLink={kickLink}
                            openLink={url => void openExternal(url)}
                            reconnect={reload => (
                                <ReconnectButton
                                    platform={Platform.Twitch}
                                    onConnected={reload}
                                />
                            )}
                        />
                    ) : (
                        <BlockedTermsSection
                            kickLink={kickLink}
                            openLink={url => void openExternal(url)}
                            reconnect={reload => (
                                <ReconnectButton
                                    platform={Platform.Twitch}
                                    onConnected={reload}
                                />
                            )}
                        />
                    )}
                </div>
            )}

            {!data && !error ? (
                <SkeletonList count={8} />
            ) : error && !data?.items.length ? (
                <p className="panel-empty">No se pudo cargar el historial de moderación.</p>
            ) : !data?.items.length ? (
                <div className="activity-feed__empty">
                    <ShieldCheck size={22} />
                    <span>
                        {kind === "all" && platform === null
                            ? "Todavía no hay acciones de moderación."
                            : "Ninguna acción coincide con los filtros."}
                    </span>
                </div>
            ) : (
                <>
                    {groups.map(group => (
                        <Fragment key={group.key}>
                            <h2 className="activity-feed__day">
                                <span>{group.label}</span>
                            </h2>

                            <ul className="activity-feed__list">
                                {group.items.map(entry => (
                                    <LogItem
                                        key={entry.id}
                                        entry={entry}
                                    />
                                ))}
                            </ul>
                        </Fragment>
                    ))}

                    {data.totalPages > 1 && (
                        <div className="activity-feed__pagination">
                            <Pagination
                                page={data.page}
                                totalPages={data.totalPages}
                                onChange={value => {
                                    setPage(value);
                                    document.querySelector(".moderation-log .panel__body")?.scrollTo({ top: 0 });
                                }}
                            />
                        </div>
                    )}
                </>
            )}
        </PanelPage>
    );
}
