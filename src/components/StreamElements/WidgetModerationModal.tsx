// src/components/StreamElements/WidgetModerationModal.tsx

"use client";

import { Check, ChevronDown, Copy, Link2, LogIn, Save, ShieldCheck, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { type SimpleIcon, siKick, siTwitch, siYoutube } from "simple-icons";

import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";
import { useToast } from "@/contexts/ToastContext";

import useEvent from "@/core/events/useEvent";

import { canModerate, type ModerationAction } from "@/services/ChatModerationService";

import { WidgetModerationCode, type WidgetModerationPlatform } from "@/shared/code/widgetModerationCode";
import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";
import type { Platform } from "@/shared/platform/Platform";
import { MessageType } from "@/shared/socket/MessageType";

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
    deleteMessage: "Borrar mensajes",
    timeout: "Timeout",
    ban: "Ban",
    warn: "Advertencias"
};

const PLATFORMS: Record<ModalPlatform, PlatformConfig> = {
    Twitch: {
        key: "twitch",
        icon: siTwitch,
        description: "Permite moderar el chat de Twitch desde el Multi-Chat de Wavyn - APP.",
        notice: "Inicia sesión con la cuenta de Twitch que administra el canal que quieres moderar.",
        extraActions: ["AutoMod"],
        hasWidget: true
    },
    Kick: {
        key: "kick",
        icon: siKick,
        description: "Permite moderar el chat de Kick desde el Multi-Chat de Wavyn - APP.",
        notice: "Inicia sesión con la cuenta propietaria o moderadora del canal.",
        hasWidget: false
    },
    YouTube: {
        key: "youtube",
        icon: siYoutube,
        description: "Permite borrar mensajes del chat de YouTube desde el Multi-Chat de Wavyn - APP.",
        warning:
            "StreamElements todavía no envía los mensajes borrados en YouTube, así que esta conexión también se usa para detectarlos.",
        notice: "Inicia sesión con la cuenta de YouTube que administra el canal que quieres moderar.",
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
    open: boolean;
    onClose: () => void;
    status: ApplicationStatus | null;
}

export default function WidgetModerationModal({ open, onClose, status }: Readonly<WidgetModerationModalProps>) {
    const { success, error } = useToast();

    const [platform, setPlatform] = useState<ModalPlatform>("Twitch");
    const [urls, setUrls] = useState(() => getWidgetUrls(status));
    const [applicationStatus, setApplicationStatus] = useState<ApplicationStatus | null>(status ?? null);

    const [saving, setSaving] = useState(false);
    const [copied, setCopied] = useState(false);
    const [showCode, setShowCode] = useState(false);

    useEvent<ApplicationStatus>(MessageType.ApplicationStatusUpdated, setApplicationStatus);

    useEffect(() => {
        if (!status) {
            return;
        }

        setApplicationStatus(status);
        setUrls(getWidgetUrls(status));
    }, [status]);

    useEffect(() => {
        if (open) {
            setCopied(false);
        }
    }, [open, platform]);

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

        previousConnections.current = connectionKey;

        if (!previous || !connectionKey) {
            return;
        }

        const connected = PLATFORM_NAMES.filter(
            (name, index) =>
                previous[index] === "false" && isConnected(applicationStatus, name) && pendingLogins.current.has(name)
        );

        connected.forEach(name => pendingLogins.current.delete(name));

        const timeouts = connected.map(name =>
            window.setTimeout(() => {
                success({
                    title: `${name} conectado`,
                    message: `La cuenta de ${name} se ha conectado correctamente.`,
                    duration: 3000
                });
            }, 3000)
        );

        return () => timeouts.forEach(timeout => window.clearTimeout(timeout));
    }, [connectionKey]);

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
                message: exception instanceof Error ? exception.message : logMessage
            });
        } finally {
            setSaving(false);
        }
    }

    function disconnect() {
        void run(
            async () => {
                await request(`/api/${config.key}/oauth/callback`, { method: "DELETE" }, `No se pudo desconectar ${platform}.`);

                success({
                    title: `${platform} desconectado`,
                    message: `La cuenta de ${platform} se ha desconectado correctamente.`,
                    duration: 3000
                });
            },
            "No se pudo desconectar",
            `Error desconectando ${platform}`
        );
    }

    async function copyCode() {
        try {
            await navigator.clipboard.writeText(code);

            setCopied(true);

            success({
                title: "Código copiado",
                message: `El código del widget de ${platform} se ha copiado al portapapeles.`,
                duration: 3000
            });

            window.setTimeout(() => setCopied(false), 2000);
        } catch (exception) {
            console.error("[WidgetModerationModal] Error copiando código:", exception);

            error({ title: "Error al copiar", message: "No se pudo copiar el código al portapapeles." });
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
                    "No se pudo eliminar la URL."
                );

                setUrls(current => ({ ...current, [platform]: "" }));

                success({
                    title: "URL eliminada",
                    message: `La URL del widget de ${platform} se ha eliminado correctamente.`,
                    duration: 3000
                });
            },
            "No se pudo eliminar",
            "Error eliminando URL"
        );
    }

    function saveUrl() {
        const value = url.trim();

        if (!value) {
            error({ title: "URL no válida", message: `Introduce la URL del widget de ${platform}.` });
            return;
        }

        if (!URL.canParse(value)) {
            error({ title: "URL no válida", message: "Introduce una URL válida para el widget de StreamElements." });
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
                    "No se pudo guardar la URL."
                );

                setUrls(current => ({ ...current, [platform]: data.url ?? value }));

                success({
                    title: "URL guardada",
                    message: `La URL del widget de ${platform} se ha guardado correctamente.`,
                    duration: 3000
                });
            },
            "No se pudo guardar",
            "Error guardando URL"
        );
    }

    if (!open) {
        return null;
    }

    const actions = getActions(config);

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
                        <span>Moderación</span>

                        <h2 id="widget-moderation-modal-title">Conexiones de moderación</h2>
                    </div>

                    <button
                        type="button"
                        className="widget-moderation-modal__close"
                        aria-label="Cerrar"
                        onClick={onClose}
                        disabled={saving}
                    >
                        <X size={15} />
                    </button>
                </header>

                <div className="widget-moderation-modal__layout">
                    <nav
                        className="widget-moderation-modal__nav"
                        aria-label="Plataformas"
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
                                        <small>{itemConnected ? "Conectado" : "Sin conectar"}</small>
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
                                    <strong>Cuenta de {platform}</strong>
                                    <span>{config.description}</span>
                                </div>

                                <span
                                    className={`widget-moderation-modal__account-status ${connected ? "widget-moderation-modal__account-status--connected" : ""}`}
                                >
                                    {connected ? <Check size={12} /> : <Link2 size={12} />}
                                    {connected ? "Conectada" : "Sin conectar"}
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
                                        <Trash2 size={14} />
                                        {saving ? "Desconectando..." : "Desconectar"}
                                    </button>
                                ) : (
                                    <Link
                                        href={`https://bcknd.xtomanuel.dev/${config.key}-oauth/authorize?origin=wavyn-app`}
                                        target="_blank"
                                        className="widget-moderation-modal__login"
                                        onClick={() => pendingLogins.current.add(platform)}
                                    >
                                        <LogIn size={14} />
                                        Iniciar sesión con {platform}
                                    </Link>
                                )}
                            </div>
                        </section>

                        {config.hasWidget && (
                            <section className="widget-moderation-modal__widget">
                                <div className="widget-moderation-modal__widget-header">
                                    <strong>Detectar mensajes borrados</strong>
                                    <span>
                                        Un Custom Widget de StreamElements avisa a Wavyn - APP cuando se borra un mensaje en el
                                        chat de {platform}, para quitarlo también de los overlays.
                                    </span>
                                </div>

                                <ol className="widget-moderation-modal__steps">
                                    <li className="widget-moderation-modal__step">
                                        <div className="widget-moderation-modal__step-title">
                                            <strong>Añade el código a un Custom Widget</strong>

                                            <div className="widget-moderation-modal__step-actions">
                                                <button
                                                    type="button"
                                                    className="widget-moderation-modal__ghost"
                                                    aria-expanded={showCode}
                                                    onClick={() => setShowCode(current => !current)}
                                                >
                                                    <ChevronDown
                                                        size={14}
                                                        className={showCode ? "widget-moderation-modal__chevron--open" : ""}
                                                    />
                                                    {showCode ? "Ocultar código" : "Ver código"}
                                                </button>

                                                <button
                                                    type="button"
                                                    className="widget-moderation-modal__copy"
                                                    onClick={copyCode}
                                                >
                                                    {copied ? <Check size={14} /> : <Copy size={14} />}
                                                    {copied ? "Copiado" : "Copiar código"}
                                                </button>
                                            </div>
                                        </div>

                                        <p>
                                            Crea un Custom Widget en tu overlay de StreamElements y pega el código en la pestaña
                                            JS.
                                        </p>

                                        {showCode && (
                                            <pre className="widget-moderation-modal__code">
                                                <code>{code}</code>
                                            </pre>
                                        )}
                                    </li>

                                    <li className="widget-moderation-modal__step">
                                        <div className="widget-moderation-modal__step-title">
                                            <strong>Guarda la URL del overlay</strong>
                                        </div>

                                        <p>Wavyn - APP la abrirá en segundo plano para recibir los eventos de moderación.</p>

                                        <div className="widget-moderation-modal__url">
                                            <input
                                                type="url"
                                                value={url}
                                                placeholder="https://streamelements.com/overlay/..."
                                                onChange={event =>
                                                    setUrls(current => ({ ...current, [platform]: event.target.value }))
                                                }
                                                disabled={saving}
                                            />

                                            <button
                                                type="button"
                                                className="widget-moderation-modal__delete"
                                                onClick={deleteUrl}
                                                disabled={!url.trim() || saving}
                                                aria-label={`Eliminar URL de ${platform}`}
                                                title={`Eliminar URL de ${platform}`}
                                            >
                                                <Trash2 size={14} />
                                            </button>

                                            <button
                                                type="button"
                                                className="widget-moderation-modal__save"
                                                onClick={saveUrl}
                                                disabled={saving}
                                            >
                                                <Save size={14} />
                                                {saving ? "Guardando..." : "Guardar"}
                                            </button>
                                        </div>
                                    </li>
                                </ol>
                            </section>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
