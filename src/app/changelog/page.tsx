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

export default function changelogPage() {
    const currentVersion = packageJson.version ?? "0.0.0";

    const [latestVersion, setLatestVersion] = useState<string | null>(null);
    const [status, setStatus] = useState<VersionStatus>("checking");
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        async function checkLatestVersion() {
            try {
                setStatus("checking");
                setError(null);

                const response = await fetch("/api/changelog/version", {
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
    const changelogAvailable = status === "available";
    const upToDate = status === "up-to-date";

    return (
        <main className="changelog-page">
            <header className="changelog-page-header">
                <div className="changelog-page-header-left">
                    <Link
                        href="/"
                        className="changelog-page-header-home"
                    >
                        <House size={16} />
                        Inicio
                    </Link>

                    <div>
                        <h1 className="changelog-page-title">Actualización</h1>

                        <p className="changelog-page-subtitle">Comprueba si existe una nueva versión de Wavyn - APP.</p>
                    </div>
                </div>
            </header>

            <div className="changelog-page-workspace">
                <section className="changelog-page-settings">
                    <div className="changelog-card-header">
                        <div className="changelog-card-header-icon">
                            <RefreshCw size={20} />
                        </div>

                        <div className="changelog-card-header-content">
                            <h2>Actualización de Wavyn - APP</h2>
                            <p>Consulta y gestiona la versión de la aplicación.</p>
                        </div>
                    </div>

                    <div className="changelog-card-body">
                        <div className="changelog-info">
                            <div className="changelog-info-row">
                                <div className="changelog-info-row-content">
                                    <span className="changelog-info-row-label">Versión instalada</span>

                                    <span className="changelog-info-row-value">v{currentVersion}</span>
                                </div>
                            </div>

                            <div className="changelog-info-row">
                                <div className="changelog-info-row-content">
                                    <span className="changelog-info-row-label">Última versión</span>

                                    <span className="changelog-info-row-value">
                                        {isChecking ? "Comprobando..." : latestVersion ? `v${latestVersion}` : "—"}
                                    </span>
                                </div>
                            </div>

                            <div className={`changelog-info-row changelog-info-row--status changelog-info-row--${status}`}>
                                <div className="changelog-info-row-status-icon">
                                    {isChecking && (
                                        <RefreshCw
                                            size={15}
                                            className="changelog-status-spinner"
                                        />
                                    )}

                                    {changelogAvailable && <Sparkles size={15} />}

                                    {upToDate && <CheckCircle2 size={15} />}

                                    {status === "error" && <RefreshCw size={15} />}
                                </div>

                                <div className="changelog-info-row-content">
                                    <span className="changelog-info-row-label">Estado</span>

                                    <span className="changelog-info-row-value">
                                        {isChecking && "Comprobando versión..."}

                                        {changelogAvailable && "Nueva versión disponible"}

                                        {upToDate && "Estás usando la última versión"}

                                        {status === "error" && "No se pudo comprobar la versión"}
                                    </span>
                                </div>
                            </div>

                            {error && <div className="changelog-error">{error}</div>}
                        </div>

                        {changelogAvailable && (
                            <div className="changelog-actions">
                                <button
                                    type="button"
                                    className="changelog-action changelog-action--primary"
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
