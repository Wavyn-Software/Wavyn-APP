"use client";

import { useEffect, useState } from "react";

type UpdateStatus = "idle" | "downloading" | "ready" | "installing" | "completed" | "error";

type UpdateInfo = {
    status: UpdateStatus;
    progress: number;
    downloaded: number;
    total: number;
    installerPath?: string;
    error?: string;
};

const INITIAL_STATUS: UpdateInfo = {
    status: "idle",
    progress: 0,
    downloaded: 0,
    total: 0
};

export default function UpdatePage() {
    const [update, setUpdate] = useState<UpdateInfo>(INITIAL_STATUS);
    const [checking, setChecking] = useState(true);
    const [updating, setUpdating] = useState(false);

    useEffect(() => {
        void checkUpdateStatus();
    }, []);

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

    async function checkUpdateStatus() {
        try {
            setChecking(true);

            const response = await fetch("/api/update/status", {
                method: "GET",
                cache: "no-store"
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = (await response.json()) as UpdateInfo;

            setUpdate(data);
        } catch (error) {
            console.error("❌ Error comprobando actualización:", error);

            setUpdate({
                status: "error",
                progress: 0,
                downloaded: 0,
                total: 0,
                error: error instanceof Error ? error.message : String(error)
            });
        } finally {
            setChecking(false);
        }
    }

    async function startUpdate() {
        if (updating) {
            return;
        }

        try {
            setUpdating(true);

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
                await installUpdate();
            }
        } catch (error) {
            console.error("❌ Error obteniendo progreso:", error);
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

    const progress = Math.min(Math.max(update.progress, 0), 100);

    const downloadedMB = update.downloaded > 0 ? (update.downloaded / 1024 / 1024).toFixed(1) : "0.0";

    const totalMB = update.total > 0 ? (update.total / 1024 / 1024).toFixed(1) : null;

    return (
        <main className="update-page">
            <section className="update-card">
                <div className="update-brand">
                    <div className="update-brand__icon">W</div>

                    <span>Wavyn - APP</span>
                </div>

                <div className="update-content">
                    {checking && (
                        <div className="update-state update-state--checking">
                            <div className="update-spinner" />

                            <h1>Comprobando actualizaciones</h1>

                            <p>Estamos comprobando si existe una nueva versión disponible.</p>
                        </div>
                    )}

                    {!checking && update.status === "idle" && (
                        <div className="update-state update-state--success">
                            <div className="update-icon update-icon--success">✓</div>

                            <h1>Todo está actualizado</h1>

                            <p>Wavyn - APP ya está utilizando la última versión disponible.</p>
                        </div>
                    )}

                    {!checking && update.status === "ready" && !updating && (
                        <div className="update-state update-state--available">
                            <div className="update-icon update-icon--update">↑</div>

                            <span className="update-badge">NUEVA VERSIÓN</span>

                            <h1>Hay una actualización disponible</h1>

                            <p>Hemos encontrado una nueva versión de Wavyn - APP. Puedes instalarla ahora.</p>

                            <button
                                className="update-button"
                                type="button"
                                onClick={() => {
                                    void startUpdate();
                                }}
                            >
                                <span>Actualizar ahora</span>
                                <span className="update-button__arrow">→</span>
                            </button>
                        </div>
                    )}

                    {update.status === "downloading" && (
                        <div className="update-state update-state--downloading">
                            <div className="update-icon update-icon--update">↓</div>

                            <h1>Descargando actualización</h1>

                            <p>La nueva versión de Wavyn - APP se está descargando.</p>

                            <div className="update-progress">
                                <div className="update-progress__header">
                                    <span>Descargando</span>

                                    <strong>{progress.toFixed(0)}%</strong>
                                </div>

                                <div className="update-progress__track">
                                    <div
                                        className="update-progress__bar"
                                        style={{
                                            width: `${progress}%`
                                        }}
                                    />
                                </div>

                                <div className="update-progress__footer">
                                    <span>{downloadedMB} MB</span>

                                    <span>{totalMB ? `${totalMB} MB` : "Calculando..."}</span>
                                </div>
                            </div>
                        </div>
                    )}

                    {update.status === "installing" && (
                        <div className="update-state update-state--installing">
                            <div className="update-spinner" />

                            <h1>Instalando actualización</h1>

                            <p>La nueva versión se ha descargado correctamente.</p>

                            <div className="update-install-status">
                                <span className="update-install-status__dot" />
                                Preparando la instalación...
                            </div>

                            <p className="update-state__hint">La aplicación se cerrará automáticamente.</p>
                        </div>
                    )}

                    {update.status === "completed" && (
                        <div className="update-state update-state--success">
                            <div className="update-icon update-icon--success">✓</div>

                            <h1>Actualización completada</h1>

                            <p>Wavyn - APP se ha actualizado correctamente.</p>
                        </div>
                    )}

                    {update.status === "error" && (
                        <div className="update-state update-state--error">
                            <div className="update-icon update-icon--error">!</div>

                            <h1>No se pudo actualizar</h1>

                            <p>{update.error ?? "No se pudo completar la actualización."}</p>

                            <button
                                className="update-button update-button--secondary"
                                type="button"
                                onClick={() => {
                                    setUpdating(false);
                                    void checkUpdateStatus();
                                }}
                            >
                                Intentar de nuevo
                            </button>
                        </div>
                    )}
                </div>

                <footer className="update-footer">
                    <span>Wavyn - APP</span>
                    <span>•</span>
                    <span>Actualizaciones automáticas</span>
                </footer>
            </section>
        </main>
    );
}
