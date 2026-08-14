// src/app/settings/page.tsx

"use client";

import { House } from "lucide-react";
import Link from "next/link";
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
            </div>
        </main>
    );
}
