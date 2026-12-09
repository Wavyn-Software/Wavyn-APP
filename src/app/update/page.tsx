// src/app/update/page.tsx

"use client";

import { CalendarDays, CheckCircle2, CircleCheck, Download, LoaderCircle, RefreshCw, RotateCcw, Sparkles } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import packageJson from "../../../package.json";
import useEvent from "@/core/events/useEvent";
import PageHeader from "@/components/Layout/PageHeader";
import Skeleton from "@/components/ui/Skeleton";
import { MessageType } from "@/shared/socket/MessageType";
import ChangelogDataComponent from "@/components/Update/ChangelogDataComponent";
import { useToast } from "@/core/toast/ToastContext";
import { fetchRunningVersion, handleUpdateReloadInPage } from "@/utils/updateReload";
import { compareVersions } from "@/utils/compareVersions";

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

/** La app no ha vuelto a abrirse en este tiempo: algo ha fallado en la instalación. */
const UPDATE_RESTART_TIMEOUT_MS = 10 * 60_000;
const UPDATE_POLL_INTERVAL_MS = 1500;

/**
 * Pasos de la instalación silenciosa vistos desde la página: la app aún responde (cerrando), no responde (el instalador
 * se está ejecutando) y vuelve a responder con la nueva versión (abriendo, justo antes de recargar).
 */
type InstallPhase = "closing" | "installing" | "starting";

const INSTALL_PHASES: { phase: InstallPhase; label: string }[] = [
    { phase: "closing", label: "Cerrando la aplicación" },
    { phase: "installing", label: "Instalando la nueva versión" },
    { phase: "starting", label: "Abriendo la nueva versión" }
];

interface InstallProgress {
    phase: InstallPhase;
    startedAt: number;
    expectedMs: number;
}

/** Lo que tardó la última instalación (medido por este navegador), para estimar el progreso de la siguiente. */
const INSTALL_DURATION_STORAGE_KEY = "wavyn-update-install-duration";
const DEFAULT_INSTALL_DURATION_MS = 60_000;
/** Se guarda antes de recargar, para que la página recargada diga que la actualización ha ido bien. */
const UPDATED_VERSION_STORAGE_KEY = "wavyn-updated-version";

function readStorage(storage: "localStorage" | "sessionStorage", key: string): string | null {
    try {
        return globalThis[storage].getItem(key);
    } catch {
        return null;
    }
}

function writeStorage(storage: "localStorage" | "sessionStorage", key: string, value: string | null) {
    try {
        if (value === null) globalThis[storage].removeItem(key);
        else globalThis[storage].setItem(key, value);
    } catch {
        // Almacenamiento bloqueado: solo se pierden la estimación o el mensaje tras recargar.
    }
}

function getExpectedInstallDuration(): number {
    const stored = Number(readStorage("localStorage", INSTALL_DURATION_STORAGE_KEY));

    return stored > 0 ? stored : DEFAULT_INSTALL_DURATION_MS;
}

/**
 * Tras ejecutar el instalador: sigue sus pasos (onPhase) hasta que la app vuelve a responder con la versión instalada.
 * Mientras tanto la app está cerrada, así que las peticiones fallidas son lo esperado.
 */
async function waitForUpdatedApp(version: string | null, onPhase: (phase: InstallPhase) => void): Promise<boolean> {
    const deadline = Date.now() + UPDATE_RESTART_TIMEOUT_MS;
    let serverWentDown = false;

    while (Date.now() < deadline) {
        const currentVersion = await fetchRunningVersion();

        if (!currentVersion) {
            serverWentDown = true;
            onPhase("installing");
        } else if (version ? currentVersion === version : serverWentDown) {
            // Sin la versión que se espera, cualquier respuesta después de cerrarse es la nueva app.
            onPhase("starting");
            return true;
        } else if (!serverWentDown) {
            onPhase("closing");
        }

        await new Promise(resolve => globalThis.setTimeout(resolve, UPDATE_POLL_INTERVAL_MS));
    }

    return false;
}

/**
 * Progreso de la instalación silenciosa. La app está cerrada mientras se ejecuta el instalador, así que no hay un
 * porcentaje real: la barra se estima con lo que tardó la última instalación y se para en el 95% hasta que la app responde.
 */
function UpdateInstallProgress({ phase, startedAt, expectedMs }: Readonly<InstallProgress>) {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const interval = globalThis.setInterval(() => setNow(Date.now()), 500);

        return () => globalThis.clearInterval(interval);
    }, []);

    const elapsed = Math.max(0, now - startedAt);
    const progress = phase === "starting" ? 100 : Math.min(95, (elapsed / expectedMs) * 100);
    const currentIndex = INSTALL_PHASES.findIndex(step => step.phase === phase);

    const stepClassName = (index: number) => {
        if (index < currentIndex) return "is-done";

        return index === currentIndex ? "is-current" : undefined;
    };

    return (
        <div
            className="update-download-progress"
            aria-live="polite"
        >
            <div className="update-download-progress-header">
                <div className="update-download-progress-label">
                    <LoaderCircle
                        size={14}
                        className="update-status-spinner"
                    />

                    <span>
                        Paso {currentIndex + 1}/{INSTALL_PHASES.length}: {INSTALL_PHASES[currentIndex].label}...
                    </span>
                </div>

                <span>{Math.round(progress)}%</span>
            </div>

            <div
                className="update-download-progress-bar"
                role="progressbar"
                aria-label="Instalación de la actualización"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress)}
            >
                <div
                    className="update-download-progress-bar-fill"
                    style={{
                        width: `${progress}%`
                    }}
                />
            </div>

            <ol className="update-install-steps">
                {INSTALL_PHASES.map((step, index) => (
                    <li
                        key={step.phase}
                        className={stepClassName(index)}
                    >
                        {step.label}
                    </li>
                ))}
            </ol>

            <div className="update-download-progress-size">
                {Math.round(elapsed / 1000)} s · La página se recargará sola cuando la aplicación vuelva a abrirse.
            </div>
        </div>
    );
}

function InfoRow({ label, children }: Readonly<{ label: string; children: React.ReactNode }>) {
    return (
        <div className="update-info-row">
            <div className="update-info-row-content">
                <span className="update-info-row-label">{label}</span>

                <span className="update-info-row-value">{children}</span>
            </div>
        </div>
    );
}

export default function UpdatePage() {
    const currentVersion = packageJson.version ?? "0.0.0";

    const [changelog, setChangelog] = useState<ChangelogEntry[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const [latestVersion, setLatestVersion] = useState<string | null>(null);
    const [status, setStatus] = useState<VersionStatus>("checking");
    const [error, setError] = useState<string | null>(null);

    const [update, setUpdate] = useState<UpdateInfo>(INITIAL_UPDATE_STATUS);
    const [updating, setUpdating] = useState(false);
    const [install, setInstall] = useState<InstallProgress | null>(null);

    const toast = useToast();

    useEffect(() => {
        const updatedVersion = readStorage("sessionStorage", UPDATED_VERSION_STORAGE_KEY);

        if (updatedVersion === null) return;

        writeStorage("sessionStorage", UPDATED_VERSION_STORAGE_KEY, null);

        toast.success({
            title: "Aplicación actualizada",
            message: updatedVersion ? `Wavyn - APP se ha actualizado a la v${updatedVersion}.` : undefined
        });
    }, [toast]);

    useEvent(MessageType.AplicationUpdateAvailable, (data: { version: string }) => {
        setLatestVersion(data.version);
    });

    /*
     * Una sola petición con todo el changelog: el último cambio no depende de
     * que la comprobación de versión termine (si falla, se muestra el más reciente).
     */
    useEffect(() => {
        async function fetchChangelog() {
            try {
                const response = await fetch("/api/changelog", {
                    method: "GET",
                    cache: "no-store"
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const data = (await response.json()) as ChangelogEntry[];

                setChangelog(Array.isArray(data) ? data : []);
            } catch (error) {
                console.error("❌ Error obteniendo el changelog:", error);

                setChangelog([]);
            } finally {
                setIsLoading(false);
            }
        }

        void fetchChangelog();
    }, []);

    /** Cambios de la última versión disponible o, si no se conoce, los más recientes. */
    const latestChange = useMemo(() => {
        const normalize = (version: string) => version.replace(/^v/, "");

        return (
            (latestVersion && changelog.find(entry => normalize(entry.version) === normalize(latestVersion))) ||
            changelog[0] ||
            null
        );
    }, [changelog, latestVersion]);

    /** Comprueba la última versión publicada: al abrir la página y con "Buscar actualizaciones". */
    const checkLatestVersion = useCallback(async () => {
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
    }, [currentVersion]);

    useEffect(() => {
        void checkLatestVersion();
    }, [checkLatestVersion]);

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
        const version = latestVersion;
        const startedAt = Date.now();

        try {
            setUpdate(current => ({
                ...current,
                status: "installing"
            }));

            // Esta página se recarga sola cuando la app vuelve a abrirse, con el mensaje de la nueva versión.
            handleUpdateReloadInPage();

            let response: Response | null = null;

            try {
                response = await fetch("/api/update/install", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    }
                });
            } catch {
                // La app puede cerrarse antes de responder: el instalador ya se está ejecutando.
            }

            if (response && !response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            setInstall({ phase: "closing", startedAt, expectedMs: getExpectedInstallDuration() });

            const updated = await waitForUpdatedApp(version, phase =>
                setInstall(current => (current && current.phase !== phase ? { ...current, phase } : current))
            );

            if (updated) {
                writeStorage("localStorage", INSTALL_DURATION_STORAGE_KEY, String(Date.now() - startedAt));
                writeStorage("sessionStorage", UPDATED_VERSION_STORAGE_KEY, version ?? "");
                globalThis.location.reload();
                return;
            }

            throw new Error("La aplicación no ha vuelto a abrirse a tiempo. Ábrela desde el menú Inicio.");
        } catch (error) {
            console.error("❌ Error instalando actualización:", error);

            setInstall(null);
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
            <PageHeader
                title="Actualización"
                subtitle="Comprueba si existe una nueva versión de Wavyn - APP."
            />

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
                            <InfoRow label="Versión instalada">v{currentVersion}</InfoRow>

                            <InfoRow label="Última versión">
                                {isChecking ? (
                                    <Skeleton
                                        width={48}
                                        height={12}
                                    />
                                ) : latestVersion ? (
                                    `v${latestVersion}`
                                ) : (
                                    "—"
                                )}
                            </InfoRow>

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

                        {!updateAvailable && (
                            <div className="update-actions">
                                <button
                                    type="button"
                                    className="update-action"
                                    onClick={() => {
                                        void checkLatestVersion();
                                    }}
                                    disabled={isChecking}
                                >
                                    <RefreshCw
                                        size={14}
                                        className={isChecking ? "update-status-spinner" : undefined}
                                    />
                                    {isChecking ? "Buscando actualizaciones..." : "Buscar actualizaciones"}
                                </button>
                            </div>
                        )}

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

                                {install && <UpdateInstallProgress {...install} />}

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
                            {isLoading ? (
                                <div
                                    className="update-changelog-skeleton"
                                    role="status"
                                    aria-label="Cargando último cambio"
                                >
                                    <Skeleton
                                        width={150}
                                        height={18}
                                    />
                                    <Skeleton
                                        width={90}
                                        height={12}
                                    />
                                    <Skeleton height={120} />
                                </div>
                            ) : latestChange ? (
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
                </section>
            </div>
        </main>
    );
}
