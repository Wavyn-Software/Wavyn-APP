// src/app/update/page.tsx

"use client";

import {
    CalendarDays,
    CheckCircle2,
    CircleCheck,
    Download,
    House,
    LoaderCircle,
    RefreshCw,
    RotateCcw,
    Sparkles
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import packageJson from "../../../package.json";
import useEvent from "@/core/events/useEvent";
import Loading from "@/components/Panel/Loading";
import { MessageType } from "@/shared/socket/MessageType";
import ChangelogDataComponent from "@/components/Update/ChangelogDataComponent";

type VersionResponse = {
    version: string;
};

type VersionStatus = "checking" | "available" | "up-to-date" | "error";

type ChangelogEntry = {
    version: string;
    type: "major" | "minor" | "patch";
    description: string;
    date: string;
};

type UpdateStatus = "idle" | "downloading" | "ready" | "installing" | "completed" | "error";

type UpdateInfo = {
    status: UpdateStatus;
    progress: number;
    downloaded: number;
    total: number;
    installerPath?: string;
    error?: string;
};

const INITIAL_UPDATE_STATUS: UpdateInfo = {
    status: "idle",
    progress: 0,
    downloaded: 0,
    total: 0
};

function compareVersions(current: string, latest: string): number {
    const currentParts = current.split(".").map(Number);
    const latestParts = latest.split(".").map(Number);

    const length = Math.max(currentParts.length, latestParts.length);

    for (let i = 0; i < length; i++) {
        const currentPart = currentParts[i] ?? 0;
        const latestPart = latestParts[i] ?? 0;

        if (currentPart < latestPart) {
            return -1;
        }

        if (currentPart > latestPart) {
            return 1;
        }
    }

    return 0;
}

export default function UpdatePage() {
    const currentVersion = packageJson.version ?? "0.0.0";

    const [localChange, setLocalChange] = useState<ChangelogEntry | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const [latestVersion, setLatestVersion] = useState<string | null>(null);
    const [status, setStatus] = useState<VersionStatus>("checking");
    const [error, setError] = useState<string | null>(null);

    const [latestChange, setLatestChange] = useState<ChangelogEntry | null>(null);

    const [update, setUpdate] = useState<UpdateInfo>(INITIAL_UPDATE_STATUS);
    const [updating, setUpdating] = useState(false);

    useEvent(MessageType.AplicationUpdateAvailable, (data: { version: string }) => {
        setLatestVersion(data.version);
    });

    useEffect(() => {
        async function fetchCurrentChangelog() {
            try {
                const response = await fetch("/api/changelog", {
                    method: "GET",
                    cache: "no-store"
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const data = await response.json();

                setLocalChange(data[0] ?? null);
            } catch {
                setLocalChange(null);
            }
        }

        void fetchCurrentChangelog();
    }, []);

    useEffect(() => {
        async function fetchLatestChange() {
            try {
                if (!latestVersion) {
                    return;
                }

                const response = await fetch(`/api/changelog/${encodeURIComponent(latestVersion)}`, {
                    method: "GET",
                    cache: "no-store"
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const data = await response.json();

                setLatestChange(data);
            } catch {
                setLatestChange(localChange);
            }

            setIsLoading(false);
        }

        void fetchLatestChange();
    }, [latestVersion]);

    useEffect(() => {
        async function checkLatestVersion() {
            try {
                setStatus("checking");
                setError(null);

                const response = await fetch("/api/update/version", {
                    method: "GET",
                    cache: "no-store"
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const data = (await response.json()) as VersionResponse;

                if (!data.version) {
                    throw new Error("La respuesta no contiene una versión.");
                }

                setLatestVersion(data.version);

                const comparison = compareVersions(currentVersion, data.version);

                setStatus(comparison < 0 ? "available" : "up-to-date");
            } catch (error) {
                console.error("❌ Error comprobando versión:", error);

                setStatus("error");

                setError(error instanceof Error ? error.message : String(error));
            }
        }

        void checkLatestVersion();
    }, [currentVersion]);

    useEffect(() => {
        if (update.status !== "downloading") {
            return;
        }

        const interval = window.setInterval(() => {
            void fetchUpdateStatus();
        }, 500);

        return () => {
            window.clearInterval(interval);
        };
    }, [update.status]);

    async function fetchUpdateStatus() {
        try {
            const response = await fetch("/api/update/status", {
                method: "GET",
                cache: "no-store"
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = (await response.json()) as UpdateInfo;

            setUpdate(data);

            if (data.status === "ready") {
                setUpdating(false);
            }
        } catch (error) {
            console.error("❌ Error obteniendo estado de actualización:", error);

            setUpdating(false);

            setUpdate(current => ({
                ...current,
                status: "error",
                error: error instanceof Error ? error.message : String(error)
            }));
        }
    }

    async function installUpdate() {
        try {
            setUpdate(current => ({
                ...current,
                status: "installing"
            }));

            const response = await fetch("/api/update/install", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = (await response.json()) as UpdateInfo;

            setUpdate(data);
        } catch (error) {
            console.error("❌ Error instalando actualización:", error);

            setUpdating(false);

            setUpdate(current => ({
                ...current,
                status: "error",
                error: error instanceof Error ? error.message : String(error)
            }));
        }
    }

    async function startUpdate() {
        if (updating) {
            return;
        }

        try {
            setUpdating(true);
            setError(null);

            // Mostramos inmediatamente el estado de descarga.
            setUpdate({
                status: "downloading",
                progress: 0,
                downloaded: 0,
                total: 0
            });

            const response = await fetch("/api/update", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = (await response.json()) as UpdateInfo;

            setUpdate(data);
        } catch (error) {
            console.error("❌ Error iniciando actualización:", error);

            setUpdating(false);

            setUpdate({
                status: "error",
                progress: 0,
                downloaded: 0,
                total: 0,
                error: error instanceof Error ? error.message : String(error)
            });
        }
    }

    const isChecking = status === "checking";
    const updateAvailable = status === "available";
    const upToDate = status === "up-to-date";

    return (
        <main className="update-page">
            <header className="update-page-header">
                <div className="update-page-header-left">
                    <Link
                        href="/"
                        className="update-page-header-home"
                    >
                        <House size={16} />
                        Inicio
                    </Link>

                    <div>
                        <h1 className="update-page-title">Actualización</h1>

                        <p className="update-page-subtitle">Comprueba si existe una nueva versión de Wavyn - APP.</p>
                    </div>
                </div>
            </header>

            <div className="update-page-workspace">
                <section className="update-page-settings">
                    <div className="update-card-header">
                        <div className="update-card-header-icon">
                            <RefreshCw size={20} />
                        </div>

                        <div className="update-card-header-content">
                            <h2>Actualización de Wavyn - APP</h2>

                            <p>Consulta y gestiona la versión de la aplicación.</p>
                        </div>
                    </div>

                    <div className="update-card-body">
                        <div className="update-info">
                            <div className="update-info-row">
                                <div className="update-info-row-content">
                                    <span className="update-info-row-label">Versión instalada</span>

                                    <span className="update-info-row-value">v{currentVersion}</span>
                                </div>
                            </div>

                            <div className="update-info-row">
                                <div className="update-info-row-content">
                                    <span className="update-info-row-label">Última versión</span>

                                    <span className="update-info-row-value">
                                        {isChecking ? "Comprobando..." : latestVersion ? `v${latestVersion}` : "—"}
                                    </span>
                                </div>
                            </div>

                            <div className={`update-info-row update-info-row--status update-info-row--${status}`}>
                                <div className="update-info-row-status-icon">
                                    {isChecking && (
                                        <RefreshCw
                                            size={15}
                                            className="update-status-spinner"
                                        />
                                    )}

                                    {updateAvailable && <Sparkles size={15} />}

                                    {upToDate && <CheckCircle2 size={15} />}

                                    {status === "error" && <RefreshCw size={15} />}
                                </div>

                                <div className="update-info-row-content">
                                    <span className="update-info-row-label">Estado</span>

                                    <span className="update-info-row-value">
                                        {isChecking && "Comprobando versión..."}

                                        {updateAvailable && "Nueva versión disponible"}

                                        {upToDate && "Estás usando la última versión"}

                                        {status === "error" && "No se pudo comprobar la versión"}
                                    </span>
                                </div>
                            </div>

                            {error && <div className="update-error">{error}</div>}
                        </div>

                        {updateAvailable && (
                            <div className="update-actions">
                                {update.status === "downloading" && (
                                    <div className="update-download-progress">
                                        <div className="update-download-progress-header">
                                            <div className="update-download-progress-label">
                                                <Download size={14} />

                                                <span>Descargando actualización...</span>
                                            </div>

                                            <span>{Math.round(update.progress)}%</span>
                                        </div>

                                        <div
                                            className="update-download-progress-bar"
                                            role="progressbar"
                                            aria-label="Descarga de la actualización"
                                            aria-valuemin={0}
                                            aria-valuemax={100}
                                            aria-valuenow={Math.round(update.progress)}
                                        >
                                            <div
                                                className="update-download-progress-bar-fill"
                                                style={{
                                                    width: `${Math.min(100, Math.max(0, update.progress))}%`
                                                }}
                                            />
                                        </div>

                                        {update.total > 0 && (
                                            <div className="update-download-progress-size">
                                                {(update.downloaded / 1024 / 1024).toFixed(1)} MB /{" "}
                                                {(update.total / 1024 / 1024).toFixed(1)} MB
                                            </div>
                                        )}
                                    </div>
                                )}

                                {update.status === "ready" && (
                                    <button
                                        type="button"
                                        className="update-action update-action--primary"
                                        onClick={() => {
                                            void installUpdate();
                                        }}
                                    >
                                        <CircleCheck size={14} />
                                        Instalar actualización
                                    </button>
                                )}

                                {update.status === "installing" && (
                                    <button
                                        type="button"
                                        className="update-action update-action--primary"
                                        disabled
                                    >
                                        <LoaderCircle
                                            size={14}
                                            className="update-status-spinner"
                                        />
                                        Instalando actualización...
                                    </button>
                                )}

                                {update.status === "idle" && (
                                    <button
                                        type="button"
                                        className="update-action update-action--primary"
                                        onClick={() => {
                                            void startUpdate();
                                        }}
                                        disabled={updating}
                                    >
                                        <Download size={14} />
                                        Descargar actualización
                                    </button>
                                )}

                                {update.status === "error" && (
                                    <button
                                        type="button"
                                        className="update-action update-action--primary"
                                        onClick={() => {
                                            void startUpdate();
                                        }}
                                    >
                                        <RotateCcw size={14} />
                                        Reintentar descarga
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </section>

                <section className="update-page-changelog">
                    {isLoading ? (
                        <Loading message="Cargando último cambio..." />
                    ) : (
                        <>
                            <div className="update-changelog-header">
                                <div className="update-changelog-header-icon">
                                    <Sparkles size={18} />
                                </div>

                                <div className="update-changelog-header-content">
                                    <h2>Último cambio</h2>

                                    <p>Novedades de la versión más reciente.</p>
                                </div>

                                <Link
                                    href="/changelog"
                                    className="update-changelog-header-link"
                                >
                                    Ver todos los cambios
                                </Link>
                            </div>

                            <div className="update-changelog-body">
                                {latestChange ? (
                                    <>
                                        <div className="update-changelog-version">
                                            <span className="update-changelog-version-number">
                                                v{latestChange.version?.replace(/^v/, "")}
                                            </span>

                                            <span className={`update-changelog-type update-changelog-type--${latestChange.type}`}>
                                                {latestChange.type === "major" && "Major"}
                                                {latestChange.type === "minor" && "Minor"}
                                                {latestChange.type === "patch" && "Patch"}
                                            </span>
                                        </div>

                                        <div className="update-changelog-date">
                                            <CalendarDays size={14} />

                                            <time>{latestChange.date.split("-").reverse().join("/")}</time>
                                        </div>

                                        <div className="update-changelog-description">
                                            <ChangelogDataComponent message={latestChange.description} />
                                        </div>
                                    </>
                                ) : (
                                    <div className="update-changelog-empty">
                                        <span>No hay información disponible.</span>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </section>
            </div>
        </main>
    );
}
