// src/components/StreamElements/WidgetModerationModal.tsx

import { t } from "@wavyn/core/i18n";
import { Check, ChevronDown, Copy, Link2, LogIn, Save, ShieldCheck, Trash2, X } from "lucide-react";
import { Link } from "react-router";
import { useEffect, useRef, useState } from "react";
import { type SimpleIcon, siKick, siTwitch, siYoutube } from "simple-icons";

import SimpleIconComponent from "@wavyn/core/components/Icons/SimpleIconComponent";
import { useToast } from "@wavyn/core/toast/ToastContext";

import useEvent from "@/core/events/useEvent";

import { canModerate, type ModerationAction } from "@wavyn/core/lib/chat/moderation";

import { WidgetModerationCode, type WidgetModerationPlatform } from "@/components/StreamElements/widgetModerationCode";
import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";
import type { Platform } from "@wavyn/core/shared/Platform";
import StableLabel from "@wavyn/core/components/ui/StableLabel";
import { MessageType } from "@/shared/socket/MessageType";
import BackendConfig from "@/config/backend";

type ModalPlatform = "Twitch" | "Kick" | "YouTube";

interface PlatformConfig {
    key: WidgetModerationPlatform;
    icon: SimpleIcon;
    description: string;
    notice: string;
    warning?: string;
    /** Acciones extra además de las de ChatModerationService. */
    extraActions?: string[];
    /**
     * La plataforma usa el Custom Widget de StreamElements para detectar
     * los mensajes borrados desde el chat original.
     */
    hasWidget: boolean;
}

const ACTION_LABELS: Record<ModerationAction, string> = {
    get deleteMessage() {
        return t("app.widgetModerationModal.deleteMessages");
    },
    timeout: "Timeout",
    ban: "Ban",
    get warn() {
        return t("app.widgetModerationModal.warnings");
    }
};

/**
 * Aviso para las plataformas que no envían el evento de mensaje eliminado:
 * lo que se borra desde su chat no se quita de los overlays.
 */
function deletedMessageWarning(platform: ModalPlatform) {
    return t("app.widgetModerationModal.doesntSendTheDeletedMessageEvent", { platform, platform2: platform });
}

const PLATFORMS: Record<ModalPlatform, PlatformConfig> = {
    Twitch: {
        key: "twitch",
        icon: siTwitch,
        get description() {
            return t("app.widgetModerationModal.letsYouModerateTheTwitchChat");
        },
        get notice() {
            return t("app.widgetModerationModal.signInWithTheTwitchAccount");
        },
        // Además de moderar: los permisos nuevos (channel:manage:redemptions, user:read:chat).
        get extraActions() {
            return [
                "AutoMod",
                t("replyBar.reply"),
                t("app.widgetModerationModal.pinMessages"),
                t("app.widgetModerationModal.channelPoints"),
                t("app.widgetModerationModal.chatNotices")
            ];
        },
        hasWidget: true
    },
    Kick: {
        key: "kick",
        icon: siKick,
        get description() {
            return t("app.widgetModerationModal.letsYouModerateTheKickChat");
        },
        get warning() {
            return deletedMessageWarning("Kick");
        },
        get notice() {
            return t("app.widgetModerationModal.signInWithTheAccountThat");
        },
        // Además de moderar: los permisos nuevos (channel:rewards:*, events:subscribe, kicks:read).
        get extraActions() {
            return [
                t("replyBar.reply"),
                t("app.widgetModerationModal.channelPoints"),
                t("app.chatEventsSection.subscriptions"),
                "KICKs"
            ];
        },
        hasWidget: false
    },
    YouTube: {
        key: "youtube",
        icon: siYoutube,
        get description() {
            return t("app.widgetModerationModal.letsYouDeleteAndReplyTo");
        },
        get warning() {
            return deletedMessageWarning("YouTube");
        },
        get notice() {
            return t("app.widgetModerationModal.signInWithTheYouTubeAccount");
        },
        get extraActions() {
            return [t("app.widgetModerationModal.replyWithAMention")];
        },
        hasWidget: false
    }
};

function getActions(config: PlatformConfig) {
    const actions = (Object.keys(ACTION_LABELS) as ModerationAction[])
        .filter(action => canModerate(config.key as Platform, action))
        .map(action => ACTION_LABELS[action]);

    return [...actions, ...(config.extraActions ?? [])];
}

const PLATFORM_NAMES = Object.keys(PLATFORMS) as ModalPlatform[];

function platformColor(platform: ModalPlatform) {
    return `#${PLATFORMS[platform].icon.hex}`;
}

function getWidgetUrls(status: ApplicationStatus | null): Record<ModalPlatform, string> {
    return {
        Twitch: status?.streamElements.twitch.widgetModeration?.url ?? "",
        Kick: status?.streamElements.kick.widgetModeration?.url ?? "",
        YouTube: ""
    };
}

function isConnected(status: ApplicationStatus | null, platform: ModalPlatform) {
    return status?.streamElements[PLATFORMS[platform].key].widgetModeration?.connected ?? false;
}

/**
 * Llama a la API y lanza un error con su mensaje si falla.
 */
async function request(url: string, init: RequestInit, fallbackError: string) {
    const response = await fetch(url, init);
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error ?? fallbackError);
    }

    return data;
}

interface WidgetModerationModalProps {
    open?: boolean;
    onClose?: () => void;
    status: ApplicationStatus | null;
    /** Muestra solo el contenido (plataformas y su configuración), sin modal. */
    inline?: boolean;
}

/**
 * Conexiones de moderación de cada plataforma (cuenta OAuth y widget de
 * mensajes borrados). Como modal o, con `inline`, dentro de la página.
 */
export default function WidgetModerationModal({
    open = false,
    onClose = () => {},
    status,
    inline = false
}: Readonly<WidgetModerationModalProps>) {
    const { success, error } = useToast();

    const [platform, setPlatform] = useState<ModalPlatform>("Twitch");
    const [urls, setUrls] = useState(() => getWidgetUrls(status));
    const [applicationStatus, setApplicationStatus] = useState<ApplicationStatus | null>(status ?? null);

    const [saving, setSaving] = useState(false);
    const [copied, setCopied] = useState(false);
    const [showCode, setShowCode] = useState(false);

    useEvent<ApplicationStatus>(MessageType.ApplicationStatusUpdated, setApplicationStatus);

    const [previousStatus, setPreviousStatus] = useState(status);

    if (status !== previousStatus) {
        setPreviousStatus(status);

        if (status) {
            setApplicationStatus(status);
            setUrls(getWidgetUrls(status));
        }
    }

    // El «copiado» es del código de una plataforma: al cambiar de plataforma o abrir el modal, se quita.
    const view = `${open}:${platform}`;
    const [previousView, setPreviousView] = useState(view);

    if (view !== previousView) {
        setPreviousView(view);
        setCopied(false);
    }

    /*
     * Avisa cuando una cuenta se conecta tras iniciar sesión desde este modal
     * (al volver del callback de OAuth). La carga inicial del estado, al abrir
     * el panel, no cuenta como conexión.
     */
    const pendingLogins = useRef(new Set<ModalPlatform>());

    const connectionKey = applicationStatus ? PLATFORM_NAMES.map(name => isConnected(applicationStatus, name)).join() : null;
    const previousConnections = useRef(connectionKey);

    useEffect(() => {
        const previous = previousConnections.current?.split(",");
        const current = connectionKey?.split(",");

        previousConnections.current = connectionKey;

        if (!previous || !current) {
            return;
        }

        const connected = PLATFORM_NAMES.filter(
            (name, index) => previous[index] === "false" && current[index] === "true" && pendingLogins.current.has(name)
        );

        connected.forEach(name => pendingLogins.current.delete(name));

        const timeouts = connected.map(name =>
            window.setTimeout(() => {
                success({
                    title: t("app.widgetModerationModal.connected", { platform: name }),
                    message: t("app.widgetModerationModal.theAccountHasBeenConnectedSuccessfully", { name }),
                    duration: 3000
                });
            }, 3000)
        );

        return () => timeouts.forEach(timeout => window.clearTimeout(timeout));
    }, [connectionKey, success]);

    const config = PLATFORMS[platform];
    const color = platformColor(platform);
    const code = WidgetModerationCode[config.key];
    const connected = isConnected(applicationStatus, platform);
    const url = urls[platform];

    /**
     * Ejecuta una acción con estado de guardado y notificaciones.
     */
    async function run(action: () => Promise<void>, errorTitle: string, logMessage: string) {
        if (saving) {
            return;
        }

        setSaving(true);

        try {
            await action();
        } catch (exception) {
            console.error(`[WidgetModerationModal] ${logMessage}:`, exception);

            error({
                title: errorTitle,
                message: exception instanceof Error ? exception.message : undefined
            });
        } finally {
            setSaving(false);
        }
    }

    function disconnect() {
        void run(
            async () => {
                await request(
                    `/api/${config.key}/oauth/callback`,
                    { method: "DELETE" },
                    t("app.widgetModerationModal.couldntDisconnect", { platform })
                );

                success({
                    title: t("app.widgetModerationModal.disconnected", { platform }),
                    message: t("app.widgetModerationModal.theAccountHasBeenDisconnectedSuccessfully", { platform }),
                    duration: 3000
                });
            },
            t("app.widgetModerationModal.couldntDisconnect2"),
            `Error desconectando ${platform}`
        );
    }

    async function copyCode() {
        try {
            await navigator.clipboard.writeText(code);

            setCopied(true);

            success({
                title: t("app.widgetModerationModal.codeCopied"),
                message: t("app.widgetModerationModal.theCodeOfTheWidgetHas", { platform }),
                duration: 3000
            });

            window.setTimeout(() => setCopied(false), 2000);
        } catch (exception) {
            console.error("[WidgetModerationModal] Error copiando código:", exception);

            error({
                title: t("app.widgetModerationModal.copyError"),
                message: t("app.widgetModerationModal.couldntCopyTheCodeToThe")
            });
        }
    }

    function deleteUrl() {
        if (!url.trim()) {
            return;
        }

        void run(
            async () => {
                await request(
                    "/api/streamelements/widget-moderation",
                    {
                        method: "DELETE",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ platform: config.key })
                    },
                    t("app.widgetModerationModal.couldntDeleteTheURL")
                );

                setUrls(current => ({ ...current, [platform]: "" }));

                success({
                    title: t("app.widgetModerationModal.urlDeleted"),
                    message: t("app.widgetModerationModal.theURLOfTheWidgetHas", { platform }),
                    duration: 3000
                });
            },
            t("app.widgetModerationModal.couldntDelete"),
            "Error eliminando URL"
        );
    }

    function saveUrl() {
        const value = url.trim();

        if (!value) {
            error({
                title: t("app.widgetModerationModal.invalidURL"),
                message: t("app.widgetModerationModal.enterTheURLOfTheWidget", { platform })
            });
            return;
        }

        if (!URL.canParse(value)) {
            error({
                title: t("app.widgetModerationModal.invalidURL"),
                message: t("app.widgetModerationModal.enterAValidURLForThe")
            });
            return;
        }

        void run(
            async () => {
                const data = await request(
                    "/api/streamelements/widget-moderation",
                    {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ platform: config.key, url: value })
                    },
                    t("app.widgetModerationModal.couldntSaveTheURL")
                );

                setUrls(current => ({ ...current, [platform]: data.url ?? value }));

                success({
                    title: t("app.widgetModerationModal.urlSaved"),
                    message: t("app.widgetModerationModal.theURLOfTheWidgetHas2", { platform }),
                    duration: 3000
                });
            },
            t("app.widgetModerationModal.couldntSave"),
            "Error guardando URL"
        );
    }

    if (!open && !inline) {
        return null;
    }

    const actions = getActions(config);

    const layout = (
        <div className={`widget-moderation-modal__layout ${inline ? "widget-moderation-modal__layout--inline" : ""}`}>
            <nav
                className="widget-moderation-modal__nav"
                aria-label={t("app.chatPlatformsSection.platforms")}
            >
                {PLATFORM_NAMES.map(item => {
                    const itemConnected = isConnected(applicationStatus, item);

                    return (
                        <button
                            key={item}
                            type="button"
                            className={`widget-moderation-modal__nav-item ${platform === item ? "widget-moderation-modal__nav-item--active" : ""}`}
                            style={{ "--platform-color": platformColor(item) } as React.CSSProperties}
                            aria-current={platform === item}
                            onClick={() => setPlatform(item)}
                        >
                            <SimpleIconComponent
                                icon={PLATFORMS[item].icon}
                                size={18}
                            />

                            <span className="widget-moderation-modal__nav-text">
                                <strong>{item}</strong>
                                <small>
                                    {itemConnected
                                        ? t("app.streamElementsConnectionModal.connected")
                                        : t("app.platformConnectionStatus.notConnected")}
                                </small>
                            </span>

                            <span className={`status-dot ${itemConnected ? "status-dot--online" : ""}`} />
                        </button>
                    );
                })}
            </nav>

            <div
                className="widget-moderation-modal__body"
                style={{ "--platform-color": color } as React.CSSProperties}
            >
                <section className="widget-moderation-modal__account">
                    <div className="widget-moderation-modal__account-main">
                        <span className="widget-moderation-modal__account-icon">
                            <SimpleIconComponent
                                icon={config.icon}
                                size={22}
                            />
                        </span>

                        <div className="widget-moderation-modal__account-text">
                            <strong>{t("app.moderationModal.accountOf", { platform })}</strong>
                            <span>{config.description}</span>
                        </div>

                        <span
                            className={`widget-moderation-modal__account-status ${connected ? "widget-moderation-modal__account-status--connected" : ""}`}
                        >
                            {connected ? <Check size={12} /> : <Link2 size={12} />}
                            {connected ? t("app.connectionsOverview.connected") : t("app.platformConnectionStatus.notConnected")}
                        </span>
                    </div>

                    <div className="widget-moderation-modal__actions-list">
                        <ShieldCheck size={14} />

                        {actions.map(action => (
                            <span key={action}>{action}</span>
                        ))}
                    </div>

                    {config.warning && <p className="widget-moderation-modal__warning">{config.warning}</p>}

                    <div className="widget-moderation-modal__account-footer">
                        {!connected && <span>{config.notice}</span>}

                        {connected ? (
                            <button
                                type="button"
                                className="widget-moderation-modal__disconnect"
                                onClick={disconnect}
                                disabled={saving}
                            >
                                <StableLabel
                                    icon={<Trash2 size={14} />}
                                    options={[
                                        t("app.streamElementsConnectionModal.disconnect"),
                                        t("app.streamElementsConnectionModal.disconnecting")
                                    ]}
                                    current={saving ? 1 : 0}
                                />
                            </button>
                        ) : (
                            <Link
                                to={BackendConfig.oauthAuthorize(config.key)}
                                target="_blank"
                                className="widget-moderation-modal__login"
                                onClick={() => pendingLogins.current.add(platform)}
                            >
                                <LogIn size={14} />
                                {t("app.moderationModal.signIn", { platform })}
                            </Link>
                        )}
                    </div>
                </section>

                {config.hasWidget && (
                    <section className="widget-moderation-modal__widget">
                        <div className="widget-moderation-modal__widget-header">
                            <strong>{t("app.widgetModerationModal.detectDeletedMessages")}</strong>
                            <span>{t("app.moderationModal.widgetHelp", { platform })}</span>
                        </div>

                        <ol className="widget-moderation-modal__steps">
                            <li className="widget-moderation-modal__step">
                                <div className="widget-moderation-modal__step-title">
                                    <strong>{t("app.widgetModerationModal.addTheCodeToACustom")}</strong>

                                    <div className="widget-moderation-modal__step-actions">
                                        <button
                                            type="button"
                                            className="widget-moderation-modal__ghost"
                                            aria-expanded={showCode}
                                            onClick={() => setShowCode(current => !current)}
                                        >
                                            <StableLabel
                                                icon={
                                                    <ChevronDown
                                                        size={14}
                                                        className={showCode ? "widget-moderation-modal__chevron--open" : ""}
                                                    />
                                                }
                                                options={[
                                                    t("app.widgetModerationModal.viewCode"),
                                                    t("app.widgetModerationModal.hideCode")
                                                ]}
                                                current={showCode ? 1 : 0}
                                            />
                                        </button>

                                        <button
                                            type="button"
                                            className="widget-moderation-modal__copy"
                                            onClick={copyCode}
                                        >
                                            <StableLabel
                                                icon={copied ? <Check size={14} /> : <Copy size={14} />}
                                                options={[t("app.widgetModerationModal.copyCode"), t("common.copied")]}
                                                current={copied ? 1 : 0}
                                            />
                                        </button>
                                    </div>
                                </div>

                                <p>{t("app.widgetModerationModal.createACustomWidgetInYour")}</p>

                                {showCode && (
                                    <pre className="widget-moderation-modal__code">
                                        <code>{code}</code>
                                    </pre>
                                )}
                            </li>

                            <li className="widget-moderation-modal__step">
                                <div className="widget-moderation-modal__step-title">
                                    <strong>{t("app.widgetModerationModal.saveTheOverlayURL")}</strong>
                                </div>

                                <p>{t("app.widgetModerationModal.wavynAPPWillOpenItIn")}</p>

                                <div className="widget-moderation-modal__url">
                                    <input
                                        type="url"
                                        value={url}
                                        placeholder="https://streamelements.com/overlay/..."
                                        onChange={event => setUrls(current => ({ ...current, [platform]: event.target.value }))}
                                        disabled={saving}
                                    />

                                    <button
                                        type="button"
                                        className="widget-moderation-modal__delete"
                                        onClick={deleteUrl}
                                        disabled={!url.trim() || saving}
                                        aria-label={t("app.widgetModerationModal.deleteURL", { platform })}
                                        title={t("app.widgetModerationModal.deleteURL", { platform })}
                                    >
                                        <Trash2 size={14} />
                                    </button>

                                    <button
                                        type="button"
                                        className="widget-moderation-modal__save"
                                        onClick={saveUrl}
                                        disabled={saving}
                                    >
                                        <StableLabel
                                            icon={<Save size={14} />}
                                            options={[t("kickRewardsSection.save"), t("streamInfoSection.saving")]}
                                            current={saving ? 1 : 0}
                                        />
                                    </button>
                                </div>
                            </li>
                        </ol>
                    </section>
                )}
            </div>
        </div>
    );

    if (inline) {
        return layout;
    }

    return (
        <div
            className="widget-moderation-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="widget-moderation-modal-title"
            onMouseDown={event => {
                if (event.target === event.currentTarget && !saving) {
                    onClose();
                }
            }}
        >
            <div className="widget-moderation-modal__content">
                <header className="widget-moderation-modal__header">
                    <div>
                        <span>{t("app.chatConnectionSection.moderation")}</span>

                        <h2 id="widget-moderation-modal-title">{t("app.widgetModerationModal.moderationConnections")}</h2>
                    </div>

                    <button
                        type="button"
                        className="widget-moderation-modal__close"
                        aria-label={t("moderationModals.close")}
                        onClick={onClose}
                        disabled={saving}
                    >
                        <X size={15} />
                    </button>
                </header>

                {layout}
            </div>
        </div>
    );
}
