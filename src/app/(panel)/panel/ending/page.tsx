// src/app/(panel)/panel/ending/page.tsx

"use client";

import { Layers, Palette, PowerOff, Save } from "lucide-react";

import AutosaveStatus from "@/components/Autosave/AutosaveStatus";

import useAutosaveStatus from "@/hooks/useAutosaveStatus";
import useEndingSettings from "@/hooks/useEndingSettings";

import useSocket from "@/core/socket/useSocket";

import { MessageType } from "@/shared/socket/MessageType";
import { useEffect, useState } from "react";
import CodeEditor from "@/components/CodeEditor/CodeEditor";
import Loading from "@/components/Panel/Loading";

export default function EventPanel() {
    const socket = useSocket();

    const { settings, setSettings, loading, saving } = useEndingSettings({
        onSaved: settings => {
            socket.send({
                type: MessageType.EndingSettingsUpdated,
                data: settings
            });
        }
    });

    const [tab, setTab] = useState<"html" | "css" | "js">("html");

    const [customOverlay, setCustomOverlay] = useState(true);

    const [html, setHtml] = useState("");
    const [css, setCss] = useState("");
    const [js, setJs] = useState("");

    const autosaveStatus = useAutosaveStatus(saving);

    useEffect(() => {
        if (!loading) {
            setCustomOverlay(settings.customOverlay);

            setHtml(settings.html);
            setCss(settings.css);
            setJs(settings.js);
        }
    }, [loading]);

    useEffect(() => {
        if (!loading) {
            setSettings({
                ...settings,
                customOverlay
            });
        }
    }, [customOverlay]);

    const saveCurrentTab = () => {
        if (tab === "html") {
            setSettings({
                ...settings,
                html
            });

            return;
        }

        if (tab === "css") {
            setSettings({
                ...settings,
                css
            });

            return;
        }

        setSettings({
            ...settings,
            js
        });
    };

    if (loading) {
        return (
            <main className="ending-panel">
                <Loading message="Cargando configuración..." />
            </main>
        );
    }

    return (
        <main className="ending-panel">
            <header className="ending-panel__header">
                <div className="ending-panel__title">
                    <PowerOff
                        className="ending-panel__title-icon"
                        size={17}
                    />

                    <span>Ending</span>
                </div>

                <div className="ending-panel__header-status">
                    <AutosaveStatus status={autosaveStatus} />

                    <div className="ending-panel-switch-container">
                        <div
                            className="ending-panel-switch-label"
                            title="Por defecto"
                        >
                            <span className="ending-panel-switch-label-text">Por defecto</span>
                            <Layers size={15} />
                        </div>
                        <button
                            type="button"
                            className={`ending-panel-switch ${customOverlay ? "ending-panel-switch--active" : ""}`}
                            role="switch"
                            aria-checked={customOverlay}
                            onClick={() => setCustomOverlay(!customOverlay)}
                        >
                            <span className="ending-panel-switch-thumb" />
                        </button>

                        <div
                            className="ending-panel-switch-label"
                            title="Personalizado"
                        >
                            <Palette size={15} />
                            <span className="ending-panel-switch-label-text">Personalizado</span>
                        </div>
                    </div>
                </div>
            </header>

            <div className={`ending-panel__fields ${!customOverlay ? "ending-panel__fields--disabled" : ""}`}>
                <div className="ending-panel__fields-tabs">
                    <button
                        type="button"
                        className={
                            tab === "html"
                                ? "ending-panel__fields-tabs-item ending-panel__fields-tabs-item--active"
                                : "ending-panel__fields-tabs-item"
                        }
                        onClick={() => setTab("html")}
                        data-active={tab === "html"}
                    >
                        HTML
                    </button>

                    <div className="ending-panel__fields-tabs-divider" />

                    <button
                        type="button"
                        className={
                            tab === "css"
                                ? "ending-panel__fields-tabs-item ending-panel__fields-tabs-item--active"
                                : "ending-panel__fields-tabs-item"
                        }
                        onClick={() => setTab("css")}
                        data-active={tab === "css"}
                    >
                        CSS
                    </button>

                    <div className="ending-panel__fields-tabs-divider" />

                    <button
                        type="button"
                        className={
                            tab === "js"
                                ? "ending-panel__fields-tabs-item ending-panel__fields-tabs-item--active"
                                : "ending-panel__fields-tabs-item"
                        }
                        onClick={() => setTab("js")}
                        data-active={tab === "js"}
                    >
                        JS
                    </button>
                </div>

                <div className="ending-panel__fields-content">
                    {tab === "html" && (
                        <CodeEditor
                            value={html}
                            language="html"
                            onChange={setHtml}
                            onBlur={() => {
                                setSettings({
                                    ...settings,
                                    html
                                });
                            }}
                        />
                    )}

                    {tab === "css" && (
                        <CodeEditor
                            value={css}
                            language="css"
                            onChange={setCss}
                            onBlur={() => {
                                setSettings({
                                    ...settings,
                                    css
                                });
                            }}
                        />
                    )}

                    {tab === "js" && (
                        <CodeEditor
                            value={js}
                            language="javascript"
                            onChange={setJs}
                            onBlur={() => {
                                setSettings({
                                    ...settings,
                                    js
                                });
                            }}
                        />
                    )}

                    <button
                        type="button"
                        className="ending-panel__fields-content-save"
                        onClick={saveCurrentTab}
                    >
                        <Save
                            className="ending-panel__fields-content-save-icon"
                            size={16}
                        />
                    </button>
                </div>
            </div>
        </main>
    );
}
