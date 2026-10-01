"use client";

import { CheckCircle2, House, RefreshCw, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import packageJson from "../../../package.json";
import ChangelogComponent from "@/components/Update/ChangelogComponent";

type VersionResponse = {
    version: string;
};

type VersionStatus = "checking" | "available" | "up-to-date" | "error";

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

    const [latestVersion, setLatestVersion] = useState<string | null>(null);
    const [status, setStatus] = useState<VersionStatus>("checking");
    const [error, setError] = useState<string | null>(null);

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
                                <button
                                    type="button"
                                    className="update-action update-action--primary"
                                >
                                    <RefreshCw size={14} />
                                    Descargar actualización
                                </button>
                            </div>
                        )}
                    </div>
                </section>

                <ChangelogComponent />
            </div>
        </main>
    );
}
