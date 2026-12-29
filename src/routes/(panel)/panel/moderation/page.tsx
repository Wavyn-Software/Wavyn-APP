// src/routes/(panel)/panel/moderation/page.tsx

import { t } from "@wavyn/core/i18n";
import { ShieldCheck, ShieldOff, UserCheck } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import useSavedState from "@wavyn/core/hooks/useSavedState";
import { apiRequest } from "@wavyn/core/lib/api";
import { isOneOf } from "@wavyn/core/lib/savedState";
import { kickPopoutChat, kickSlug } from "@/lib/kickLinks";
import openExternal from "@/lib/openExternal";
import { toModerationEntry } from "@/lib/chat/moderationLog";
import ModerationLogList from "@wavyn/core/components/Moderation/ModerationLogList";

import type { ModerationLogKind, ModerationLogPage } from "@/shared/models/ModerationLogEntry";
import { PLATFORM_LABELS, Platform } from "@wavyn/core/shared/Platform";
import { MessageType } from "@/shared/socket/MessageType";
import { TUTORIALS } from "@/lib/tutorials";

const PAGE_SIZE = 25;

const PLATFORM_ICONS: Record<Platform, { icon: SimpleIcon; color: string }> = {
    [Platform.Twitch]: { icon: siTwitch, color: `#${siTwitch.hex}` },
    [Platform.Kick]: { icon: siKick, color: `#${siKick.hex}` },
    [Platform.YouTube]: { icon: siYoutube, color: `#${siYoutube.hex}` }
};

const KINDS: { kind: ModerationLogKind; label: string }[] = [
    {
        kind: "all",
        get label() {
            return t("app.moderation.all");
        }
    },
    {
        kind: "sanctions",
        get label() {
            return t("userCard.sanctions");
        }
    },
    {
        kind: "messages",
        get label() {
            return t("userCard.messages");
        }
    },
    {
        kind: "channel",
        get label() {
            return t("app.moderation.settings");
        }
    }
];

const isKind = isOneOf(KINDS.map(({ kind }) => kind));
const isPlatformFilter = isOneOf([null, ...Object.values(Platform)]);

/** Quién ha hecho qué en el canal: sanciones, mensajes borrados, AutoMod, modos del chat y modo escudo. */
export default function ModerationPanel() {
    const { status } = useApplicationStatus();
    const twitchConnected = Boolean(status?.streamElements.twitch.widgetModeration?.connected);
    const kickLink = kickPopoutChat(kickSlug(status));
    /** Lo que está abierto sobre el historial: las solicitudes de desbaneo o los términos bloqueados. */
    const [tool, setTool] = useState<"unban" | "terms" | null>(null);
    const toggleTool = (value: "unban" | "terms") => setTool(current => (current === value ? null : value));

    const [kind, setKind] = useSavedState<ModerationLogKind>("wavyn.moderationLog.kind", "all", isKind);
    const [platform, setPlatform] = useSavedState<Platform | null>("wavyn.moderationLog.platform", null, isPlatformFilter);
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
        // Carga del servidor: el estado cambia al llegar la respuesta.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void load();
    }, [load]);

    // Una acción nueva: se vuelve a leer la página que se está viendo.
    useEvent(MessageType.ModerationLogUpdated, () => void load());

    const entries = useMemo(() => (data?.items ?? []).flatMap(toModerationEntry), [data]);

    function filter(change: () => void) {
        change();
        setPage(1);
    }

    const toolbar = (
        <div className="activity-feed__toolbar">
            <div
                className="activity-feed__filters"
                role="group"
                aria-label={t("app.activityFeed.filterByPlatform")}
            >
                <button
                    type="button"
                    className={`activity-feed__chip ${platform === null ? "activity-feed__chip--active" : ""}`}
                    aria-pressed={platform === null}
                    onClick={() => filter(() => setPlatform(null))}
                >
                    {t("app.moderation.all2")}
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
                aria-label={t("app.moderation.filterByActionType")}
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
            title={t("app.chatConnectionSection.moderation")}
            className="activity-feed moderation-log"
            tutorial={TUTORIALS.moderation}
            toolbar={toolbar}
            actions={
                <>
                    {twitchConnected && (
                        <>
                            <HeaderToggle
                                active={tool === "unban"}
                                activeLabel={t("app.moderation.unbans")}
                                inactiveLabel={t("app.moderation.unbans")}
                                activeIcon={UserCheck}
                                inactiveIcon={UserCheck}
                                title={t("app.moderation.twitchUnbanRequests")}
                                onToggle={() => toggleTool("unban")}
                            />
                            <HeaderToggle
                                active={tool === "terms"}
                                activeLabel={t("blockedTermsSection.blockedTerms")}
                                inactiveLabel={t("blockedTermsSection.blockedTerms")}
                                activeIcon={ShieldOff}
                                inactiveIcon={ShieldOff}
                                title={t("app.moderation.blockedTermsOfTheTwitchChat")}
                                onToggle={() => toggleTool("terms")}
                            />
                        </>
                    )}
                    {data && <span className="panel-pill">{t("app.moderationPanel.actions", { count: data.total })}</span>}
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
                <p className="panel-empty">{t("app.moderation.couldntLoadTheModerationHistory")}</p>
            ) : !data?.items.length ? (
                <div className="activity-feed__empty">
                    <ShieldCheck size={22} />
                    <span>
                        {kind === "all" && platform === null
                            ? t("app.moderation.thereAreNoModerationActionsYet")
                            : t("app.moderation.noActionMatchesTheFilters")}
                    </span>
                </div>
            ) : (
                <>
                    <ModerationLogList entries={entries} />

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
