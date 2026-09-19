// src/app/settings/page.tsx

"use client";

import { Download, House, Upload } from "lucide-react";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";

import ConfirmModal from "@/components/Modal/ConfirmModal";
import { useToast } from "@/contexts/ToastContext";
import useSettings from "@/hooks/useSettings";

export default function SettingsPage() {
    const { settings, setSettings, loading: settingsLoading, saving: settingsSaving } = useSettings();

    const [storageExporting, setStorageExporting] = useState(false);
    const [storageImporting, setStorageImporting] = useState(false);

    const [importFile, setImportFile] = useState<File | null>(null);
    const [importModalOpen, setImportModalOpen] = useState(false);

    const importInputRef = useRef<HTMLInputElement>(null);

    const { success, error } = useToast();

    const changeSetting = useCallback(
        (key: string, value: string) => {
            setSettings(current => {
                if (current[key] === value) {
                    return current;
                }

                return {
                    ...current,
                    [key]: value
                };
            });
        },
        [setSettings]
    );

    function toggleSetting(key: string) {
        const enabled = settings[key] === "true";

        changeSetting(key, enabled ? "false" : "true");
    }

    async function exportStorage() {
        if (storageExporting) {
            return;
        }

        setStorageExporting(true);

        try {
            const response = await fetch("/api/storage");

            if (!response.ok) {
                throw new Error("No se ha podido exportar el almacenamiento.");
            }

            const blob = await response.blob();

            const contentDisposition = response.headers.get("Content-Disposition");

            const fileNameMatch = contentDisposition?.match(/filename="([^"]+)"/);

            const fileName = fileNameMatch?.[1] ?? "OBS-Stream-backup.zip";

            const url = URL.createObjectURL(blob);

            const link = document.createElement("a");

            link.href = url;
            link.download = fileName;

            document.body.appendChild(link);
            link.click();
            link.remove();

            URL.revokeObjectURL(url);

            success({
                title: "Almacenamiento exportado",
                message: `La copia de seguridad ${fileName} se ha descargado correctamente.`
            });
        } catch (exception) {
            console.error("[Settings] Error exportando almacenamiento:", exception);

            error({
                title: "Error al exportar",
                message: exception instanceof Error ? exception.message : "No se ha podido exportar el almacenamiento."
            });
        } finally {
            setStorageExporting(false);
        }
    }

    function selectImportFile() {
        if (storageImporting || storageExporting) {
            return;
        }

        importInputRef.current?.click();
    }

    function handleImportFile(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];

        event.target.value = "";

        if (!file) {
            return;
        }

        if (!file.name.toLowerCase().endsWith(".zip")) {
            error({
                title: "Archivo no válido",
                message: "El archivo seleccionado debe ser un ZIP."
            });

            return;
        }

        setImportFile(file);
        setImportModalOpen(true);
    }

    function cancelImport() {
        if (storageImporting) {
            return;
        }

        setImportModalOpen(false);
        setImportFile(null);
    }

    async function confirmImport() {
        if (!importFile || storageImporting) {
            return;
        }

        setImportModalOpen(false);
        setStorageImporting(true);

        try {
            const formData = new FormData();

            formData.append("file", importFile);

            const response = await fetch("/api/storage", {
                method: "POST",
                body: formData
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error ?? "No se ha podido importar el almacenamiento.");
            }

            const channel = new BroadcastChannel("obs-stream-app");

            channel.postMessage({
                type: "reload"
            });

            channel.close();

            success({
                title: "Almacenamiento importado",
                message: "La copia de seguridad se ha restaurado correctamente."
            });
        } catch (exception) {
            console.error("[Settings] Error importando almacenamiento:", exception);

            error({
                title: "Error al importar",
                message: exception instanceof Error ? exception.message : "No se ha podido importar el almacenamiento."
            });
        } finally {
            setStorageImporting(false);
            setImportFile(null);
        }
    }

    return (
        <main className="dashboard">
            <header className="dashboard-header">
                <div className="dashboard-header-left">
                    <Link
                        href="/"
                        className="dashboard-header-home"
                    >
                        <House size={16} />
                        Inicio
                    </Link>

                    <div>
                        <h1 className="dashboard-title">Configuración</h1>

                        <p className="dashboard-subtitle">Configura el comportamiento de la aplicación.</p>
                    </div>
                </div>
            </header>

            <div className="dashboard-workspace">
                <section className="dashboard-settings">
                    <div className="dashboard-sectionHeader">
                        <div>
                            <span className="dashboard-sectionEyebrow">Aplicación</span>

                            <h2>Configuración general</h2>
                        </div>
                    </div>

                    {settingsLoading ? (
                        <div className="alert-editor-loading">
                            <div className="alert-editor-loading-spinner" />

                            <div className="alert-editor-loading-content">
                                <strong>Cargando configuración</strong>

                                <span>Preparando la configuración...</span>
                            </div>
                        </div>
                    ) : (
                        <div className="settings-panel">
                            <div className="settings-option">
                                <div className="settings-option-content">
                                    <strong>Iniciar con Windows</strong>

                                    <small>Inicia automáticamente la aplicación cuando se inicia Windows.</small>
                                </div>

                                <button
                                    type="button"
                                    className={`settings-switch ${
                                        settings["application.auto_start"] === "true" ? "settings-switch--active" : ""
                                    }`}
                                    role="switch"
                                    aria-checked={settings["application.auto_start"] === "true"}
                                    disabled={settingsSaving}
                                    onClick={() => toggleSetting("application.auto_start")}
                                >
                                    <span className="settings-switch-thumb" />
                                </button>
                            </div>

                            <div className="settings-option">
                                <div className="settings-option-content">
                                    <strong>Abrir navegador al iniciar</strong>

                                    <small>Abre automáticamente el panel de la aplicación en el navegador al iniciar.</small>
                                </div>

                                <button
                                    type="button"
                                    className={`settings-switch ${
                                        settings["application.auto_open_browser"] === "true" ? "settings-switch--active" : ""
                                    }`}
                                    role="switch"
                                    aria-checked={settings["application.auto_open_browser"] === "true"}
                                    disabled={settingsSaving}
                                    onClick={() => toggleSetting("application.auto_open_browser")}
                                >
                                    <span className="settings-switch-thumb" />
                                </button>
                            </div>
                        </div>
                    )}
                </section>

                <section className="dashboard-settings">
                    <div className="dashboard-sectionHeader">
                        <div>
                            <span className="dashboard-sectionEyebrow">Datos</span>

                            <h2>Almacenamiento</h2>
                        </div>
                    </div>

                    <div className="settings-panel">
                        <div className="settings-option">
                            <div className="settings-option-content">
                                <strong>Exportar almacenamiento</strong>

                                <small>
                                    Exporta la carpeta de datos de OBS-Stream a un archivo ZIP para realizar una copia de
                                    seguridad.
                                </small>
                            </div>

                            <button
                                type="button"
                                className="settings-action"
                                disabled={storageExporting || storageImporting}
                                onClick={exportStorage}
                            >
                                <Download size={15} />

                                {storageExporting ? "Exportando..." : "Exportar"}
                            </button>
                        </div>

                        <div className="settings-option">
                            <div className="settings-option-content">
                                <strong>Importar almacenamiento</strong>

                                <small>
                                    Restaura una copia de seguridad ZIP de OBS-Stream. Los datos actuales serán sobrescritos.
                                </small>
                            </div>

                            <button
                                type="button"
                                className="settings-action"
                                disabled={storageExporting || storageImporting}
                                onClick={selectImportFile}
                            >
                                <Upload size={15} />

                                {storageImporting ? "Importando..." : "Importar"}
                            </button>

                            <input
                                ref={importInputRef}
                                type="file"
                                accept=".zip,application/zip"
                                hidden
                                onChange={handleImportFile}
                            />
                        </div>
                    </div>
                </section>
            </div>

            <ConfirmModal
                open={importModalOpen}
                title="Importar almacenamiento"
                message={
                    importFile
                        ? `La importación de "${importFile.name}" sobrescribirá los datos actuales de OBS-Stream. Se recomienda realizar una exportación antes de continuar. ¿Quieres continuar?`
                        : "La importación sobrescribirá los datos actuales de OBS-Stream. ¿Quieres continuar?"
                }
                confirmText="Importar"
                cancelText="Cancelar"
                loading={storageImporting}
                onConfirm={confirmImport}
                onCancel={cancelImport}
            />
        </main>
    );
}
