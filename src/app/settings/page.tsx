// src/app/settings/page.tsx

"use client";

import { useCallback } from "react";

import useSettings from "@/hooks/useSettings";

export default function SettingsPage() {
    const { settings, setSettings, loading: settingsLoading, saving: settingsSaving } = useSettings();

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

    return (
        <main className="dashboard">
            <header className="dashboard-header">
                <div>
                    <h1 className="dashboard-title">Configuración</h1>

                    <p className="dashboard-subtitle">Configura el comportamiento de la aplicación.</p>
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
                            <label className="settings-option">
                                <input
                                    type="checkbox"
                                    checked={settings["application.auto_start"] === "true"}
                                    onChange={() => toggleSetting("application.auto_start")}
                                />

                                <span>
                                    <strong>Iniciar con Windows</strong>

                                    <small>Inicia automáticamente la aplicación cuando se inicia Windows.</small>
                                </span>
                            </label>

                            <label className="settings-option">
                                <input
                                    type="checkbox"
                                    checked={settings["application.auto_open_browser"] === "true"}
                                    onChange={() => toggleSetting("application.auto_open_browser")}
                                />

                                <span>
                                    <strong>Abrir navegador al iniciar</strong>

                                    <small>Abre automáticamente el panel de la aplicación en el navegador al iniciar.</small>
                                </span>
                            </label>

                            {settingsSaving && <span>Guardando...</span>}
                        </div>
                    )}
                </section>
            </div>
        </main>
    );
}
