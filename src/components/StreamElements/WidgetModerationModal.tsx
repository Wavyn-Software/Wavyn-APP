// src/components/StreamElements/WidgetModerationModal.tsx

"use client";

import { Check, Copy, Save, Trash2, X } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { type SimpleIcon, siKick, siTwitch, siYoutube } from "simple-icons";

import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";
import { useToast } from "@/contexts/ToastContext";

import useEvent from "@/core/events/useEvent";

import { WidgetModerationCode, type WidgetModerationPlatform } from "@/shared/code/widgetModerationCode";
import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";
import { MessageType } from "@/shared/socket/MessageType";

type ModalPlatform = "Twitch" | "Kick" | "YouTube";

interface PlatformConfig {
    key: WidgetModerationPlatform;
    icon: SimpleIcon;
    description: string;
    warning?: string;
    notice: string;
    /** La plataforma usa además el Custom Widget de StreamElements. */
    hasWidget: boolean;
}

const PLATFORMS: Record<ModalPlatform, PlatformConfig> = {
    Twitch: {
        key: "twitch",
        icon: siTwitch,
        description: "Conecta tu cuenta de Twitch para permitir que Wavyn - APP acceda a las funciones de moderación del chat.",
        warning:
            "La función de eliminar mensajes del chat de Twitch no esta implmentada en StreamElements actualmente. Cuando esté disponible, se eliminará este login.",
        notice: "Necesitas iniciar sesión con la cuenta de Twitch que administra el canal que quieres moderar.",
        hasWidget: true
    },
    Kick: {
        key: "kick",
        icon: siKick,
        description: "Conecta Kick para moderar mensajes, aplicar timeout y ban desde el multichat.",
        notice: "Inicia sesión con la cuenta propietaria o moderadora del canal.",
        hasWidget: true
    },
    YouTube: {
        key: "youtube",
        icon: siYoutube,
        description: "Conecta tu cuenta de YouTube para permitir que Wavyn - APP acceda a las funciones de moderación del chat.",
        warning:
            "Actualmente, StreamElements no recibe los eventos de eliminación de mensajes del chat de YouTube. Cuando esté disponible, se eliminará este login.",
        notice: "Necesitas iniciar sesión con la cuenta de YouTube que administra el canal que quieres moderar.",
        hasWidget: false
    }
};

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

function Section({
    eyebrow,
    title,
    action,
    className,
    children
}: Readonly<{ eyebrow: string; title: ReactNode; action?: ReactNode; className?: string; children: ReactNode }>) {
    return (
        <section className={`widget-moderation-modal__section ${className ?? ""}`}>
            <div className="widget-moderation-modal__section-header">
                <div>
                    <span>{eyebrow}</span>

                    <h3>{title}</h3>
                </div>

                {action}
            </div>

            {children}
        </section>
    );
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
     * Avisa cuando una cuenta pasa a estar conectada (tras volver
     * de la ventana de OAuth).
     */
    const connectionKey = PLATFORM_NAMES.map(name => isConnected(applicationStatus, name)).join();
    const previousConnections = useRef(connectionKey);

    useEffect(() => {
        const previous = previousConnections.current.split(",");

        previousConnections.current = connectionKey;

        const timeouts = PLATFORM_NAMES.filter(
            (name, index) => previous[index] === "false" && isConnected(applicationStatus, name)
        ).map(name =>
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

                        <h2 id="widget-moderation-modal-title">Configuración de moderación</h2>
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

                <div className="widget-moderation-modal__tabs">
                    {PLATFORM_NAMES.map(item => (
                        <button
                            key={item}
                            type="button"
                            className={`widget-moderation-modal__tab ${platform === item ? "widget-moderation-modal__tab--active" : ""}`}
                            style={{ "--platform-color": platformColor(item) } as React.CSSProperties}
                            onClick={() => setPlatform(item)}
                        >
                            <SimpleIconComponent
                                icon={PLATFORMS[item].icon}
                                size={18}
                            />

                            <span>{item}</span>
                        </button>
                    ))}
                </div>

                <div className="widget-moderation-modal__body">
                    <Section
                        eyebrow={platform}
                        title={`Conecta tu cuenta de ${platform}`}
                    >
                        <div
                            className="widget-moderation-modal__platform-infopanel"
                            style={{ "--platform-color": color } as React.CSSProperties}
                        >
                            <p className="widget-moderation-modal__platform-description">{config.description}</p>

                            {config.warning && <strong>{config.warning}</strong>}

                            <div className="widget-moderation-modal__platform-notice">
                                <span>{config.notice}</span>
                            </div>

                            <div className="widget-moderation-modal__platform-login-container">
                                {connected ? (
                                    <>
                                        <button
                                            type="button"
                                            className="widget-moderation-modal__platform-login widget-moderation-modal__platform-login--connected"
                                            disabled
                                        >
                                            <Check size={18} />

                                            <span>{platform} conectado</span>
                                        </button>

                                        <button
                                            type="button"
                                            className="widget-moderation-modal__platform-disconnect"
                                            onClick={disconnect}
                                            disabled={saving}
                                        >
                                            <Trash2 size={16} />

                                            <span>{saving ? "Desconectando..." : `Desconectar ${platform}`}</span>
                                        </button>
                                    </>
                                ) : (
                                    <Link
                                        href={`https://bcknd.xtomanuel.dev/${config.key}-oauth/authorize?origin=wavyn-app`}
                                        target="_blank"
                                        className="widget-moderation-modal__platform-login"
                                    >
                                        <SimpleIconComponent
                                            icon={config.icon}
                                            size={18}
                                            color={color}
                                        />

                                        <span>Iniciar sesión con {platform}</span>
                                    </Link>
                                )}
                            </div>
                        </div>
                    </Section>

                    {config.hasWidget && (
                        <>
                            <Section
                                eyebrow="URL del Widget"
                                title={
                                    <>
                                        Configura el widget de <span style={{ color }}>{platform}</span>
                                    </>
                                }
                            >
                                <p className="widget-moderation-modal__description">
                                    Copia la URL del Custom Widget de StreamElements. Esta URL se utilizará automáticamente para
                                    manejar los eventos de moderación.
                                </p>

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
                                        aria-label={`Eliminar URL de ${platform}`}
                                        title={`Eliminar URL de ${platform}`}
                                    >
                                        <Trash2 size={14} />
                                        <span>Eliminar</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={saveUrl}
                                        disabled={saving}
                                    >
                                        <Save size={14} />
                                        <span>{saving ? "Guardando..." : "Guardar"}</span>
                                    </button>
                                </div>
                            </Section>

                            <Section
                                eyebrow="Custom Widget"
                                title="Añade este código a StreamElements"
                                className="widget-moderation-modal__section--code"
                                action={
                                    <button
                                        type="button"
                                        className="widget-moderation-modal__copy"
                                        onClick={copyCode}
                                    >
                                        {copied ? <Check size={14} /> : <Copy size={14} />}
                                        <span>{copied ? "Copiado" : "Copiar código"}</span>
                                    </button>
                                }
                            >
                                <p className="widget-moderation-modal__description">
                                    Crea un Custom Widget en StreamElements y pega el siguiente código en el editor JavaScript.
                                </p>

                                <div className="widget-moderation-modal__code">
                                    <pre>
                                        <code>{code}</code>
                                    </pre>
                                </div>
                            </Section>

                            <div className="widget-moderation-modal__platform-info">
                                <SimpleIconComponent
                                    icon={config.icon}
                                    size={18}
                                />

                                <span>
                                    Este widget está configurado para <strong>{platform.toLowerCase()}</strong>.
                                </span>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
