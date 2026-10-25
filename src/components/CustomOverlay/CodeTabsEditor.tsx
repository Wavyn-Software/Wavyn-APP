// src/components/CustomOverlay/CodeTabsEditor.tsx

"use client";

import { Save } from "lucide-react";
import { useState } from "react";

import CodeEditor from "@/components/CodeEditor/CodeEditor";

export type CodeTab = "html" | "css" | "js";

export type CodeSources = Record<CodeTab, string>;

const TABS: { id: CodeTab; label: string; language: "html" | "css" | "javascript" }[] = [
    { id: "html", label: "HTML", language: "html" },
    { id: "css", label: "CSS", language: "css" },
    { id: "js", label: "JS", language: "javascript" }
];

interface Props {
    sources: CodeSources;
    onChange: (tab: CodeTab, value: string) => void;
    onSave: (tab: CodeTab) => void;
    /** Guarda también al perder el foco. */
    saveOnBlur?: boolean;
    disabled?: boolean;
    label?: string;
}

/**
 * Editor de código con pestañas HTML / CSS / JS y botón de guardar.
 */
export default function CodeTabsEditor({
    sources,
    onChange,
    onSave,
    saveOnBlur = false,
    disabled = false,
    label = "Código personalizado"
}: Readonly<Props>) {
    const [tab, setTab] = useState<CodeTab>("html");

    const current = TABS.find(item => item.id === tab) ?? TABS[0];

    return (
        <div className={`code-tabs ${disabled ? "code-tabs--disabled" : ""}`}>
            <div
                className="code-tabs__list"
                role="tablist"
                aria-label={label}
            >
                {TABS.map(item => (
                    <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={tab === item.id}
                        className={`code-tabs__tab ${tab === item.id ? "code-tabs__tab--active" : ""}`}
                        onClick={() => setTab(item.id)}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            <div className="code-tabs__editor">
                <CodeEditor
                    value={sources[tab]}
                    language={current.language}
                    onChange={value => onChange(tab, value)}
                    onBlur={saveOnBlur ? () => onSave(tab) : undefined}
                />

                <button
                    type="button"
                    className="code-tabs__save"
                    onClick={() => onSave(tab)}
                    title="Guardar código"
                    aria-label="Guardar código"
                >
                    <Save size={16} />
                </button>
            </div>
        </div>
    );
}
