// src/app/update/page.tsx

"use client";

import { useEffect, useRef, useState } from "react";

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

    const [started, setStarted] = useState(false);

    const installingRef = useRef(false);

    useEffect(() => {
        if (started) {
            return;
        }

        setStarted(true);

        void startUpdate();
    }, [started]);

    useEffect(() => {
        if (update.status !== "downloading" && update.status !== "ready") {
            return;
        }

        if (update.status === "ready") {
            if (!installingRef.current) {
                installingRef.current = true;

                void installUpdate();
            }

            return;
        }

        const interval = window.setInterval(() => {
            void fetchUpdateStatus();
        }, 500);

        return () => {
            window.clearInterval(interval);
        };
    }, [update.status]);

    async function startUpdate() {
        try {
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

            installingRef.current = false;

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
                <div
                    style={{
                        marginBottom: "32px"
                    }}
                >
                    <h1>Actualizando Wavyn - APP</h1>

                    <p>
                        {update.status === "downloading" && "Descargando la nueva versión..."}

                        {update.status === "ready" && "Actualización descargada."}

                        {update.status === "installing" && "Instalando la nueva versión..."}

                        {update.status === "completed" && "Actualización completada."}

                        {update.status === "error" && "No se pudo completar la actualización."}

                        {update.status === "idle" && "Preparando actualización..."}
                    </p>
                </div>

                {update.status === "downloading" && (
                    <>
                        <div
                            style={{
                                width: "100%",
                                height: "12px",
                                borderRadius: "999px",
                                overflow: "hidden",
                                background: "rgba(255,255,255,0.1)"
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

                {update.status === "ready" && <p>Preparando la instalación...</p>}

                {update.status === "installing" && (
                    <div>
                        <p>Preparando la instalación...</p>

                        <div
                            style={{
                                width: "100%",
                                height: "12px",
                                borderRadius: "999px",
                                overflow: "hidden",
                                background: "rgba(255,255,255,0.1)"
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
                    </div>
                )}

                {update.status === "completed" && <p>La actualización se ha instalado correctamente.</p>}

                {update.status === "error" && (
                    <div>
                        <p>{update.error ?? "Ha ocurrido un error desconocido."}</p>

                        <button
                            type="button"
                            onClick={() => {
                                installingRef.current = false;

                                setStarted(false);
                                setUpdate(INITIAL_STATUS);
                            }}
                        >
                            Reintentar
                        </button>
                    </div>
                )}
            </section>
        </main>
    );
}
