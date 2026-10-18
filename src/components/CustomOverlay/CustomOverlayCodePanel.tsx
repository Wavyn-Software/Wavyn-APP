"use client";

import { useState } from "react";
import { Save, type LucideIcon } from "lucide-react";

import AutosaveStatus from "@/components/Autosave/AutosaveStatus";
import type { AutosaveStatusType } from "@/components/Autosave/AutosaveStatus";
import CodeEditor from "@/components/CodeEditor/CodeEditor";

type CodeTab = "html" | "css" | "js";

interface CustomOverlayCodePanelProps {
    title: string;
    icon: LucideIcon;
    customOverlay: boolean;
    autosaveStatus: AutosaveStatusType;
    html: string;
    css: string;
    js: string;
    onCustomOverlayChange: (enabled: boolean) => void;
    onCodeChange: (tab: CodeTab, value: string) => void;
    onSave: (tab: CodeTab) => void;
}

export default function CustomOverlayCodePanel({
    title,
    icon: Icon,
    customOverlay,
    autosaveStatus,
    html,
    css,
    js,
    onCustomOverlayChange,
    onCodeChange,
    onSave
}: Readonly<CustomOverlayCodePanelProps>) {
    const [tab, setTab] = useState<CodeTab>("html");
    const source = { html, css, js }[tab];

    return (
        <main className="custom-editor overlay-custom-editor">
            <header className="custom-editor__header">
                <div className="custom-editor__heading">
                    <Icon size={18} />
                    <h1>{title}</h1>
                </div>
                <div className="overlay-custom-editor__header-actions">
                    <AutosaveStatus status={autosaveStatus} />
                </div>
            </header>

            <section className="custom-editor__content overlay-custom-editor__content">
                <div className="custom-editor__mode">
                    <div>
                        <strong>Usar diseño personalizado</strong>
                        <span>Al activarlo, este código reemplaza el diseño visual predeterminado.</span>
                    </div>
                    <label className="custom-editor__switch" aria-label="Usar diseno personalizado">
                        <input type="checkbox" checked={customOverlay} onChange={event => onCustomOverlayChange(event.target.checked)} />
                        <span className="custom-editor__switch-track" />
                    </label>
                </div>

                <div className={`custom-code-fields overlay-custom-editor__fields ${!customOverlay ? "overlay-custom-editor__fields--disabled" : ""}`}>
                    <div className="custom-code-fields__tabs" role="tablist" aria-label={`Código de ${title}`}>
                        {(["html", "css", "js"] as CodeTab[]).map(item => (
                            <button
                                key={item}
                                type="button"
                                role="tab"
                                aria-selected={tab === item}
                                className={tab === item ? "custom-code-fields__tab custom-code-fields__tab--active" : "custom-code-fields__tab"}
                                onClick={() => setTab(item)}
                            >
                                {item.toUpperCase()}
                            </button>
                        ))}
                    </div>
                    <div className="custom-code-fields__editor overlay-custom-editor__source">
                        <CodeEditor
                            value={source}
                            language={tab === "js" ? "javascript" : tab}
                            onChange={value => onCodeChange(tab, value)}
                            onBlur={() => onSave(tab)}
                        />
                        <button type="button" className="overlay-custom-editor__save" onClick={() => onSave(tab)} title="Guardar código" aria-label="Guardar código">
                            <Save size={16} />
                        </button>
                    </div>
                </div>
            </section>
        </main>
    );
}
