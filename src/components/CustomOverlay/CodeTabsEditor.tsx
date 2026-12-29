// src/components/CustomOverlay/CodeTabsEditor.tsx

import { Save } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { t } from "@wavyn/core/i18n";
import CodeEditor from "@/components/CodeEditor/CodeEditor";

export type CodeTab = "html" | "css" | "js";

export type CodeSources = Record<CodeTab, string>;

const TABS: { id: CodeTab; label: string; language: "html" | "css" | "javascript" }[] = [
    { id: "html", label: "HTML", language: "html" },
    { id: "css", label: "CSS", language: "css" },
    { id: "js", label: "JS", language: "javascript" }
];

interface Props {
    /** Código guardado. */
    sources: CodeSources;
    /** Se llama al guardar (botón o Ctrl+S) con el código de las tres pestañas. */
    onSave: (sources: CodeSources) => void;
    label?: string;
}

/**
 * Editor de código con pestañas HTML / CSS / JS.
 *
 * Los cambios no se guardan solos: se editan en local y solo se guardan
 * con el botón o con Ctrl+S. Mientras haya cambios sin guardar se avisa.
 *
 * Para editar otro código (p. ej. otra alerta o variante), el padre debe
 * cambiar la `key` del componente, así se descarta el borrador anterior.
 */
export default function CodeTabsEditor({ sources, onSave, label = t("app.codeTabsEditor.customCode") }: Readonly<Props>) {
    const [tab, setTab] = useState<CodeTab>("html");

    const [draft, setDraft] = useState<CodeSources>(sources);

    const isTabDirty = (id: CodeTab) => draft[id] !== sources[id];

    const dirty = TABS.some(item => isTabDirty(item.id));

    const { html, css, js } = sources;
    const previousSources = useRef(sources);

    /*
     * Si el código guardado cambia desde fuera y no había nada pendiente
     * respecto al valor anterior, el borrador se sincroniza.
     */
    useEffect(() => {
        const previous = previousSources.current;
        const next = { html, css, js };

        previousSources.current = next;

        setDraft(currentDraft => (TABS.every(item => currentDraft[item.id] === previous[item.id]) ? next : currentDraft));
    }, [html, css, js]);

    const current = TABS.find(item => item.id === tab) ?? TABS[0];

    function save() {
        if (dirty) {
            onSave(draft);
        }
    }

    return (
        <div
            className={`code-tabs ${dirty ? "code-tabs--dirty" : ""}`}
            data-tutorial="editor"
        >
            <div className="code-tabs__header">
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

                            {isTabDirty(item.id) && (
                                <span
                                    className="code-tabs__dirty-dot"
                                    title={t("app.codeTabsEditor.unsavedChanges")}
                                />
                            )}
                        </button>
                    ))}
                </div>

                {dirty && (
                    <div
                        className="code-tabs__unsaved"
                        role="status"
                    >
                        <span>{t("app.codeTabsEditor.thereAreUnsavedChanges")}</span>

                        <button
                            type="button"
                            className="code-tabs__unsaved-save"
                            onClick={save}
                            title={t("app.codeTabsEditor.saveCtrlS")}
                        >
                            <Save size={13} />
                            {t("kickRewardsSection.save")}
                        </button>
                    </div>
                )}
            </div>

            <div className="code-tabs__editor">
                <CodeEditor
                    value={draft[tab]}
                    language={current.language}
                    onChange={value => setDraft(currentDraft => ({ ...currentDraft, [tab]: value }))}
                    onSave={save}
                />
            </div>
        </div>
    );
}
