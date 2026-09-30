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
        <main
            style={{
                minHeight: "100vh",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "24px"
            }}
        >
            <section
                style={{
                    width: "100%",
                    maxWidth: "520px",
                    textAlign: "center"
                }}
            >
                {checking && (
                    <>
                        <h1>Wavyn - APP</h1>

                        <p>Comprobando si hay una nueva versión...</p>
                    </>
                )}

                {!checking && update.status === "idle" && (
                    <>
                        <h1>No hay actualizaciones</h1>

                        <p>Wavyn - APP ya está utilizando la última versión disponible.</p>
                    </>
                )}

                {!checking && update.status === "ready" && !updating && (
                    <>
                        <h1>Nueva versión disponible</h1>

                        <p>Hay una nueva versión de Wavyn - APP disponible.</p>

                        <button
                            type="button"
                            onClick={() => {
                                void startUpdate();
                            }}
                        >
                            Actualizar
                        </button>
                    </>
                )}

                {update.status === "downloading" && (
                    <>
                        <h1>Actualizando Wavyn - APP</h1>

                        <p>Descargando la nueva versión...</p>

                        <div
                            style={{
                                width: "100%",
                                height: "12px",
                                borderRadius: "999px",
                                overflow: "hidden",
                                background: "rgba(255,255,255,0.1)",
                                marginTop: "32px"
                            }}
                        >
                            <div
                                style={{
                                    width: `${progress}%`,
                                    height: "100%",
                                    transition: "width 200ms ease"
                                }}
                            />
                        </div>

                        <div
                            style={{
                                display: "flex",
                                justifyContent: "space-between",
                                marginTop: "12px"
                            }}
                        >
                            <span>{progress.toFixed(0)}%</span>

                            <span>
                                {downloadedMB} MB
                                {totalMB ? ` / ${totalMB} MB` : ""}
                            </span>
                        </div>
                    </>
                )}

                {update.status === "installing" && (
                    <>
                        <h1>Instalando actualización</h1>

                        <p>La nueva versión se ha descargado correctamente.</p>

                        <p>Preparando la instalación...</p>

                        <div
                            style={{
                                width: "100%",
                                height: "12px",
                                borderRadius: "999px",
                                overflow: "hidden",
                                background: "rgba(255,255,255,0.1)",
                                marginTop: "32px"
                            }}
                        >
                            <div
                                style={{
                                    width: "100%",
                                    height: "100%"
                                }}
                            />
                        </div>

                        <p>La aplicación se cerrará automáticamente.</p>
                    </>
                )}

                {update.status === "completed" && (
                    <>
                        <h1>Actualización completada</h1>

                        <p>La actualización se ha instalado correctamente.</p>
                    </>
                )}

                {update.status === "error" && (
                    <>
                        <h1>Error</h1>

                        <p>{update.error ?? "No se pudo completar la actualización."}</p>

                        <button
                            type="button"
                            onClick={() => {
                                setUpdating(false);

                                void checkUpdateStatus();
                            }}
                        >
                            Reintentar
                        </button>
                    </>
                )}
            </section>
        </main>
    );
}
