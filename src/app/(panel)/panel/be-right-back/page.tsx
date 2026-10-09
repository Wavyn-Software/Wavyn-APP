// src/app/(panel)/panel/be-right-back/page.tsx

"use client";

import { SkipBack, Save, Layers, Palette } from "lucide-react";

import AutosaveStatus from "@/components/Autosave/AutosaveStatus";

import useAutosaveStatus from "@/hooks/useAutosaveStatus";
import useBeRightBackSettings from "@/hooks/useBeRightBackSettings";

import useSocket from "@/core/socket/useSocket";

import { MessageType } from "@/shared/socket/MessageType";
import { useEffect, useState } from "react";
import CodeEditor from "@/components/CodeEditor/CodeEditor";
import Loading from "@/components/Panel/Loading";

export default function EventPanel() {
    const socket = useSocket();

    const { settings, setSettings, loading, saving } = useBeRightBackSettings({
        onSaved: settings => {
            socket.send({
                type: MessageType.BeRightBackSettingsUpdated,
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
            <main className="be-right-back-panel">
                <Loading message="Cargando configuración..." />
            </main>
        );
    }

    return (
        <main className="be-right-back-panel">
            <header className="be-right-back-panel__header">
                <div className="be-right-back-panel__title">
                    <SkipBack
                        className="be-right-back-panel__title-icon"
                        size={17}
                    />

                    <span>Be Right Back</span>
                </div>

                <div className="be-right-back-panel__header-status">
                    <AutosaveStatus status={autosaveStatus} />

                    <div className="be-right-back-panel-switch-container">
                        <div
                            className="be-right-back-panel-switch-label"
                            title="Por defecto"
                        >
                            <span className="be-right-back-panel-switch-label-text">Por defecto</span>
                            <Layers size={15} />
                        </div>
                        <button
                            type="button"
                            className={`be-right-back-panel-switch ${customOverlay ? "be-right-back-panel-switch--active" : ""}`}
                            role="switch"
                            aria-checked={customOverlay}
                            onClick={() => setCustomOverlay(!customOverlay)}
                        >
                            <span className="be-right-back-panel-switch-thumb" />
                        </button>

                        <div
                            className="be-right-back-panel-switch-label"
                            title="Personalizado"
                        >
                            <Palette size={15} />
                            <span className="be-right-back-panel-switch-label-text">Personalizado</span>
                        </div>
                    </div>
                </div>
            </header>

            <div className={`be-right-back-panel__fields ${!customOverlay ? "be-right-back-panel__fields--disabled" : ""}`}>
                <div className="be-right-back-panel__fields-tabs">
                    <button
                        type="button"
                        className={
                            tab === "html"
                                ? "be-right-back-panel__fields-tabs-item be-right-back-panel__fields-tabs-item--active"
                                : "be-right-back-panel__fields-tabs-item"
                        }
                        onClick={() => setTab("html")}
                        data-active={tab === "html"}
                    >
                        HTML
                    </button>

                    <div className="be-right-back-panel__fields-tabs-divider" />

                    <button
                        type="button"
                        className={
                            tab === "css"
                                ? "be-right-back-panel__fields-tabs-item be-right-back-panel__fields-tabs-item--active"
                                : "be-right-back-panel__fields-tabs-item"
                        }
                        onClick={() => setTab("css")}
                        data-active={tab === "css"}
                    >
                        CSS
                    </button>

                    <div className="be-right-back-panel__fields-tabs-divider" />

                    <button
                        type="button"
                        className={
                            tab === "js"
                                ? "be-right-back-panel__fields-tabs-item be-right-back-panel__fields-tabs-item--active"
                                : "be-right-back-panel__fields-tabs-item"
                        }
                        onClick={() => setTab("js")}
                        data-active={tab === "js"}
                    >
                        JS
                    </button>
                </div>

                <div className="be-right-back-panel__fields-content">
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
                        className="be-right-back-panel__fields-content-save"
                        onClick={saveCurrentTab}
                    >
                        <Save
                            className="be-right-back-panel__fields-content-save-icon"
                            size={16}
                        />
                    </button>
                </div>
            </div>
        </main>
    );
}
