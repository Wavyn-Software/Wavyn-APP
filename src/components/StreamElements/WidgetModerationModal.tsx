// src/components/StreamElements/WidgetModerationModal.tsx

"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import useEvent from "@/core/events/useEvent";
import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";
import { MessageType } from "@/shared/socket/MessageType";

import { siKick, siTwitch, siYoutube } from "simple-icons";

import { WidgetModerationCode, type WidgetModerationPlatform } from "@/shared/code/widgetModerationCode";

import SimpleIconComponent from "@/components/Icons/SimpleIconComponent";

import { Check, Copy, Save, Trash2, X } from "lucide-react";

import { useToast } from "@/contexts/ToastContext";
import Link from "next/link";

type ModalPlatform = "Twitch" | "Kick" | "YouTube";

interface WidgetModerationModalProps {
    open: boolean;
    onClose: () => void;
    status: ApplicationStatus | null;
}

const PLATFORM_MAP: Partial<Record<ModalPlatform, WidgetModerationPlatform>> = {
    Twitch: "twitch",
    Kick: "kick",
    YouTube: "youtube"
};

export default function WidgetModerationModal({ open, onClose, status }: Readonly<WidgetModerationModalProps>) {
    const { success, error } = useToast();

    const [platform, setPlatform] = useState<ModalPlatform>("Twitch");

    const [urls, setUrls] = useState({
        Twitch: status?.streamElements.twitch.widgetModeration?.url ?? "",
        Kick: status?.streamElements.kick.widgetModeration?.url ?? "",
        YouTube: ""
    });

    const [applicationStatus, setApplicationStatus] = useState<ApplicationStatus | null>(status ?? null);

    const [saving, setSaving] = useState(false);
    const [copied, setCopied] = useState(false);

    const twitchConnected = applicationStatus?.streamElements.twitch.widgetModeration?.connected ?? false;
    const kickConnected = applicationStatus?.streamElements.kick.widgetModeration?.connected ?? false;
    const youtubeConnected = applicationStatus?.streamElements.youtube.widgetModeration?.connected ?? false;

    useEvent<ApplicationStatus>(MessageType.ApplicationStatusUpdated, updatedStatus => {
        console.log("[WidgetModerationModal] ApplicationStatus actualizado:", updatedStatus);

        setApplicationStatus(updatedStatus);
    });

    useEffect(() => {
        if (!status) {
            return;
        }

        setApplicationStatus(status);

        setUrls({
            Twitch: status.streamElements.twitch.widgetModeration?.url ?? "",
            Kick: status.streamElements.kick.widgetModeration?.url ?? "",
            YouTube: ""
        });
    }, [status]);

    useEffect(() => {
        if (!open) {
            return;
        }

        setCopied(false);
    }, [open, platform]);

    const previousYouTubeConnected = useRef(youtubeConnected);
    const previousTwitchConnected = useRef(twitchConnected);
    const previousKickConnected = useRef(kickConnected);

    useEffect(() => {
        const wasTwitchConnected = previousTwitchConnected.current;
        const wasYouTubeConnected = previousYouTubeConnected.current;
        const wasKickConnected = previousKickConnected.current;

        previousTwitchConnected.current = twitchConnected;
        previousYouTubeConnected.current = youtubeConnected;
        previousKickConnected.current = kickConnected;

        let timeoutTwitch: number | null = null;
        let timeoutYouTube: number | null = null;
        let timeoutKick: number | null = null;

        if (!wasTwitchConnected && twitchConnected) {
            timeoutTwitch = window.setTimeout(() => {
                success({
                    title: "Twitch conectado",
                    message: "La cuenta de Twitch se ha conectado correctamente.",
                    duration: 3000
                });
            }, 3000);
        }

        if (!wasYouTubeConnected && youtubeConnected) {
            timeoutYouTube = window.setTimeout(() => {
                success({
                    title: "YouTube conectado",
                    message: "La cuenta de YouTube se ha conectado correctamente.",
                    duration: 3000
                });
            }, 3000);
        }

        if (!wasKickConnected && kickConnected) {
            timeoutKick = window.setTimeout(() => {
                success({ title: "Kick conectado", message: "La cuenta de Kick se ha conectado correctamente.", duration: 3000 });
            }, 3000);
        }

        return () => {
            timeoutTwitch && window.clearTimeout(timeoutTwitch);
            timeoutYouTube && window.clearTimeout(timeoutYouTube);
            timeoutKick && window.clearTimeout(timeoutKick);
        };
    }, [youtubeConnected, twitchConnected, kickConnected, success]);

    const platformKey = PLATFORM_MAP[platform];

    const code = useMemo(() => {
        if (!platformKey) {
            return null;
        }

        return WidgetModerationCode[platformKey];
    }, [platformKey]);

    function getPlatformIcon() {
        switch (platform) {
            case "Twitch":
                return siTwitch;

            case "Kick":
                return siKick;

            case "YouTube":
                return siYoutube;
        }
    }

    function getPlatformColor() {
        switch (platform) {
            case "Twitch":
                return `#${siTwitch.hex}`;

            case "Kick":
                return `#${siKick.hex}`;

            case "YouTube":
                return `#${siYoutube.hex}`;
        }
    }

    const platformIcon = getPlatformIcon();
    const platformColor = getPlatformColor();

    async function disconnectTwitch() {
        if (saving) {
            return;
        }

        setSaving(true);

        try {
            const response = await fetch("/api/twitch/oauth/callback", {
                method: "DELETE"
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error ?? "No se pudo desconectar Twitch.");
            }

            success({
                title: "Twitch desconectado",
                message: "La cuenta de Twitch se ha desconectado correctamente.",
                duration: 3000
            });
        } catch (exception) {
            console.error("[WidgetModerationModal] Error desconectando Twitch:", exception);

            error({
                title: "No se pudo desconectar",
                message: exception instanceof Error ? exception.message : "No se pudo desconectar Twitch."
            });
        } finally {
            setSaving(false);
        }
    }

    async function disconnectYouTube() {
        if (saving) {
            return;
        }

        setSaving(true);

        try {
            const response = await fetch("/api/youtube/oauth/callback", {
                method: "DELETE"
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error ?? "No se pudo desconectar YouTube.");
            }

            success({
                title: "YouTube desconectado",
                message: "La cuenta de YouTube se ha desconectado correctamente.",
                duration: 3000
            });
        } catch (exception) {
            console.error("[WidgetModerationModal] Error desconectando YouTube:", exception);

            error({
                title: "No se pudo desconectar",
                message: exception instanceof Error ? exception.message : "No se pudo desconectar YouTube."
            });
        } finally {
            setSaving(false);
        }
    }

    async function disconnectKick() {
        if (saving) return;
        setSaving(true);
        try {
            const response = await fetch("/api/kick/oauth/callback", { method: "DELETE" });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error ?? "No se pudo desconectar Kick.");
            success({ title: "Kick desconectado", message: "La cuenta de Kick se ha desconectado correctamente.", duration: 3000 });
        } catch (exception) {
            error({ title: "No se pudo desconectar", message: exception instanceof Error ? exception.message : "No se pudo desconectar Kick." });
        } finally {
            setSaving(false);
        }
    }

    async function copyCode() {
        if (!code) {
            return;
        }

        try {
            await navigator.clipboard.writeText(code);

            setCopied(true);

            success({
                title: "Código copiado",
                message: `El código del widget de ${platform} se ha copiado al portapapeles.`,
                duration: 3000
            });

            window.setTimeout(() => {
                setCopied(false);
            }, 2000);
        } catch (exception) {
            console.error("[WidgetModerationModal] Error copiando código:", exception);

            error({
                title: "Error al copiar",
                message: "No se pudo copiar el código al portapapeles."
            });
        }
    }

    async function deleteUrl() {
        if (!platformKey) {
            return;
        }

        const url = urls[platform].trim();

        if (!url || saving) {
            return;
        }

        setSaving(true);

        try {
            const response = await fetch("/api/streamelements/widget-moderation", {
                method: "DELETE",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    platform: platformKey
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error ?? "No se pudo eliminar la URL.");
            }

            setUrls(current => ({
                ...current,
                [platform]: ""
            }));

            success({
                title: "URL eliminada",
                message: `La URL del widget de ${platform} se ha eliminado correctamente.`,
                duration: 3000
            });
        } catch (exception) {
            console.error("[WidgetModerationModal] Error eliminando URL:", exception);

            error({
                title: "No se pudo eliminar",
                message: exception instanceof Error ? exception.message : "No se pudo eliminar la URL del widget."
            });
        } finally {
            setSaving(false);
        }
    }

    async function saveUrl() {
        if (!platformKey) {
            return;
        }

        const url = urls[platform].trim();

        if (!url) {
            error({
                title: "URL no válida",
                message: `Introduce la URL del widget de ${platform}.`
            });

            return;
        }

        try {
            new URL(url);
        } catch {
            error({
                title: "URL no válida",
                message: "Introduce una URL válida para el widget de StreamElements."
            });

            return;
        }

        setSaving(true);

        try {
            const response = await fetch("/api/streamelements/widget-moderation", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    platform: platformKey,
                    url
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error ?? "No se pudo guardar la URL.");
            }

            setUrls(current => ({
                ...current,
                [platform]: data.url ?? url
            }));

            success({
                title: "URL guardada",
                message: `La URL del widget de ${platform} se ha guardado correctamente.`,
                duration: 3000
            });
        } catch (exception) {
            console.error("[WidgetModerationModal] Error guardando URL:", exception);

            error({
                title: "No se pudo guardar",
                message: exception instanceof Error ? exception.message : "No se pudo guardar la URL."
            });
        } finally {
            setSaving(false);
        }
    }

    function renderPlatformContent() {
        switch (platform) {
            case "Twitch":
                return (
                    <>
                        <section className="widget-moderation-modal__section">
                            <div className="widget-moderation-modal__section-header">
                                <div>
                                    <span>Twitch</span>

                                    <h3>Conecta tu cuenta de Twitch</h3>
                                </div>
                            </div>

                            <div
                                className="widget-moderation-modal__platform-infopanel"
                                style={
                                    {
                                        "--platform-color": platformColor
                                    } as React.CSSProperties
                                }
                            >
                                <p className="widget-moderation-modal__platform-description">
                                    Conecta tu cuenta de Twitch para permitir que Wavyn - APP acceda a las funciones de moderación
                                    del chat.
                                </p>

                                <strong>
                                    La función de eliminar mensajes del chat de Twitch no esta implmentada en StreamElements
                                    actualmente. Cuando esté disponible, se eliminará este login.
                                </strong>

                                <div className="widget-moderation-modal__platform-notice">
                                    <span>
                                        Necesitas iniciar sesión con la cuenta de Twitch que administra el canal que quieres
                                        moderar.
                                    </span>
                                </div>

                                {twitchConnected ? (
                                    <div className="widget-moderation-modal__platform-login-container">
                                        <button
                                            type="button"
                                            className="widget-moderation-modal__platform-login widget-moderation-modal__platform-login--connected"
                                            disabled
                                        >
                                            <Check size={18} />

                                            <span>Twitch conectado</span>
                                        </button>

                                        <button
                                            type="button"
                                            className="widget-moderation-modal__platform-disconnect"
                                            onClick={disconnectTwitch}
                                            disabled={saving}
                                        >
                                            <Trash2 size={16} />

                                            <span>{saving ? "Desconectando..." : "Desconectar Twitch"}</span>
                                        </button>
                                    </div>
                                ) : (
                                    <div className="widget-moderation-modal__platform-login-container">
                                        <Link
                                            href="https://bcknd.xtomanuel.dev/twitch-oauth/authorize?origin=wavyn-app"
                                            target="_blank"
                                            className="widget-moderation-modal__platform-login"
                                        >
                                            <SimpleIconComponent
                                                icon={platformIcon}
                                                size={18}
                                                color={platformColor}
                                            />

                                            <span>Iniciar sesión con Twitch</span>
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </section>

                        <section className="widget-moderation-modal__section">
                            <div className="widget-moderation-modal__section-header">
                                <div>
                                    <span>URL del Widget</span>

                                    <h3>
                                        Configura el widget de{" "}
                                        <span
                                            style={{
                                                color: platformColor
                                            }}
                                        >
                                            {platform}
                                        </span>
                                    </h3>
                                </div>
                            </div>

                            <p className="widget-moderation-modal__description">
                                Copia la URL del Custom Widget de StreamElements. Esta URL se utilizará automáticamente para
                                manejar los eventos de moderación.
                            </p>

                            <div className="widget-moderation-modal__url">
                                <input
                                    type="url"
                                    value={urls[platform]}
                                    placeholder="https://streamelements.com/overlay/..."
                                    onChange={event =>
                                        setUrls(current => ({
                                            ...current,
                                            [platform]: event.target.value
                                        }))
                                    }
                                    disabled={saving}
                                />

                                <button
                                    type="button"
                                    className="widget-moderation-modal__delete"
                                    onClick={deleteUrl}
                                    disabled={!urls[platform].trim() || saving}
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
                        </section>

                        <section className="widget-moderation-modal__section widget-moderation-modal__section--code">
                            <div className="widget-moderation-modal__section-header">
                                <div>
                                    <span>Custom Widget</span>

                                    <h3>Añade este código a StreamElements</h3>
                                </div>

                                <button
                                    type="button"
                                    className="widget-moderation-modal__copy"
                                    onClick={copyCode}
                                >
                                    {copied ? (
                                        <>
                                            <Check size={14} />
                                            <span>Copiado</span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy size={14} />
                                            <span>Copiar código</span>
                                        </>
                                    )}
                                </button>
                            </div>

                            <p className="widget-moderation-modal__description">
                                Crea un Custom Widget en StreamElements y pega el siguiente código en el editor JavaScript.
                            </p>

                            <div className="widget-moderation-modal__code">
                                <pre>
                                    <code>{code}</code>
                                </pre>
                            </div>
                        </section>

                        <div className="widget-moderation-modal__platform-info">
                            <SimpleIconComponent
                                icon={platformIcon}
                                size={18}
                            />

                            <span>
                                Este widget está configurado para <strong>{platform.toLowerCase()}</strong>.
                            </span>
                        </div>
                    </>
                );

            case "Kick":
                return (
                    <>
                        <section className="widget-moderation-modal__section">
                            <div className="widget-moderation-modal__section-header"><div><span>Kick</span><h3>Conecta tu cuenta de Kick</h3></div></div>
                            <div className="widget-moderation-modal__platform-infopanel" style={{ "--platform-color": platformColor } as React.CSSProperties}>
                                <p className="widget-moderation-modal__platform-description">Conecta Kick para moderar mensajes, aplicar timeout y ban desde el multichat.</p>
                                <div className="widget-moderation-modal__platform-notice"><span>Inicia sesión con la cuenta propietaria o moderadora del canal.</span></div>
                                {kickConnected ? (
                                    <div className="widget-moderation-modal__platform-login-container">
                                        <button type="button" className="widget-moderation-modal__platform-login widget-moderation-modal__platform-login--connected" disabled><Check size={18}/><span>Kick conectado</span></button>
                                        <button type="button" className="widget-moderation-modal__platform-disconnect" onClick={disconnectKick} disabled={saving}><Trash2 size={16}/><span>{saving ? "Desconectando..." : "Desconectar Kick"}</span></button>
                                    </div>
                                ) : (
                                    <div className="widget-moderation-modal__platform-login-container">
                                        <Link href="https://bcknd.xtomanuel.dev/kick-oauth/authorize?origin=wavyn-app" target="_blank" className="widget-moderation-modal__platform-login"><SimpleIconComponent icon={platformIcon} size={18} color={platformColor}/><span>Iniciar sesión con Kick</span></Link>
                                    </div>
                                )}
                            </div>
                        </section>
                        <section className="widget-moderation-modal__section">
                            <div className="widget-moderation-modal__section-header"><div><span>URL del Widget</span><h3>Configura el widget de Kick</h3></div></div>
                            <p className="widget-moderation-modal__description">Copia la URL del Custom Widget de StreamElements para manejar los eventos de moderación.</p>
                            <div className="widget-moderation-modal__url">
                                <input type="url" value={urls.Kick} placeholder="https://streamelements.com/overlay/..." onChange={event => setUrls(current => ({ ...current, Kick: event.target.value }))} disabled={saving}/>
                                <button type="button" className="widget-moderation-modal__delete" onClick={deleteUrl} disabled={!urls.Kick.trim() || saving}><Trash2 size={14}/><span>Eliminar</span></button>
                                <button type="button" onClick={saveUrl} disabled={saving}><Save size={14}/><span>{saving ? "Guardando..." : "Guardar"}</span></button>
                            </div>
                        </section>
                        <section className="widget-moderation-modal__section widget-moderation-modal__section--code">
                            <div className="widget-moderation-modal__section-header"><div><span>Custom Widget</span><h3>Añade este código a StreamElements</h3></div><button type="button" className="widget-moderation-modal__copy" onClick={copyCode}>{copied ? <><Check size={14}/><span>Copiado</span></> : <><Copy size={14}/><span>Copiar</span></>}</button></div>
                            <div className="widget-moderation-modal__code"><pre><code>{code}</code></pre></div>
                        </section>
                    </>
                );

            case "YouTube":
                return (
                    <section className="widget-moderation-modal__section">
                        <div className="widget-moderation-modal__section-header">
                            <div>
                                <span>YouTube</span>

                                <h3>Conecta tu cuenta de YouTube</h3>
                            </div>
                        </div>

                        <div
                            className="widget-moderation-modal__platform-infopanel"
                            style={
                                {
                                    "--platform-color": platformColor
                                } as React.CSSProperties
                            }
                        >
                            <p className="widget-moderation-modal__platform-description">
                                Conecta tu cuenta de YouTube para permitir que Wavyn - APP acceda a las funciones de moderación
                                del chat.
                            </p>

                            <strong>
                                Actualmente, StreamElements no recibe los eventos de eliminación de mensajes del chat de YouTube.
                                Cuando esté disponible, se eliminará este login.
                            </strong>

                            <div className="widget-moderation-modal__platform-notice">
                                <span>
                                    Necesitas iniciar sesión con la cuenta de YouTube que administra el canal que quieres moderar.
                                </span>
                            </div>

                            {youtubeConnected ? (
                                <div className="widget-moderation-modal__platform-login-container">
                                    <button
                                        type="button"
                                        className="widget-moderation-modal__platform-login widget-moderation-modal__platform-login--connected"
                                        disabled
                                    >
                                        <Check size={18} />

                                        <span>YouTube conectado</span>
                                    </button>

                                    <button
                                        type="button"
                                        className="widget-moderation-modal__platform-disconnect"
                                        onClick={disconnectYouTube}
                                        disabled={saving}
                                    >
                                        <Trash2 size={16} />

                                        <span>{saving ? "Desconectando..." : "Desconectar YouTube"}</span>
                                    </button>
                                </div>
                            ) : (
                                <div className="widget-moderation-modal__platform-login-container">
                                    <Link
                                        href="https://bcknd.xtomanuel.dev/youtube-oauth/authorize?origin=wavyn-app"
                                        target="_blank"
                                        className="widget-moderation-modal__platform-login"
                                    >
                                        <SimpleIconComponent
                                            icon={platformIcon}
                                            size={18}
                                        />

                                        <span>Iniciar sesión con YouTube</span>
                                    </Link>
                                </div>
                            )}
                        </div>
                    </section>
                );
        }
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
                    {(["Twitch", "Kick", "YouTube"] as ModalPlatform[]).map(item => {
                        const itemData = (() => {
                            switch (item) {
                                case "Twitch":
                                    return siTwitch;

                                case "Kick":
                                    return siKick;

                                case "YouTube":
                                    return siYoutube;
                            }
                        })();

                        return (
                            <button
                                key={item}
                                type="button"
                                className={`widget-moderation-modal__tab ${
                                    platform === item ? "widget-moderation-modal__tab--active" : ""
                                }`}
                                style={
                                    {
                                        "--platform-color": `#${itemData.hex}`
                                    } as React.CSSProperties
                                }
                                onClick={() => setPlatform(item)}
                            >
                                <SimpleIconComponent
                                    icon={itemData}
                                    size={18}
                                />

                                <span>{item}</span>
                            </button>
                        );
                    })}
                </div>

                <div className="widget-moderation-modal__body">{renderPlatformContent()}</div>
            </div>
        </div>
    );
}
