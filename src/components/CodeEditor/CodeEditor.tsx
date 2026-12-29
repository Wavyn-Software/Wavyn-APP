// src/components/CodeEditor/CodeEditor.tsx

import { useEffect, useRef } from "react";

import { EditorState } from "@codemirror/state";

import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection } from "@codemirror/view";

import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";

import { bracketMatching, foldGutter, indentOnInput, syntaxHighlighting, defaultHighlightStyle } from "@codemirror/language";

import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";

import { linter, lintGutter, type Diagnostic } from "@codemirror/lint";

import { validateCss, validateHtml, validateJavaScript, type CodeEditorLanguage } from "@/components/CodeEditor/validators";

interface CodeEditorProps {
    value: string;
    language: CodeEditorLanguage;
    onChange: (value: string) => void;
    onBlur?: () => void;
    /** Se llama con Ctrl+S / Cmd+S. */
    onSave?: () => void;
}

function getLanguageExtension(language: CodeEditorLanguage) {
    switch (language) {
        case "html":
            return html();

        case "css":
            return css();

        case "javascript":
            return javascript({
                jsx: true
            });
    }
}

async function validate(language: CodeEditorLanguage, code: string): Promise<Diagnostic[]> {
    switch (language) {
        case "html":
            return await validateHtml(code);

        case "css":
            return validateCss(code);

        case "javascript":
            return validateJavaScript(code);
    }
}

export default function CodeEditor({ value, language, onChange, onBlur, onSave }: Readonly<CodeEditorProps>) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const editorRef = useRef<EditorView | null>(null);

    const onChangeRef = useRef(onChange);
    const onBlurRef = useRef(onBlur);
    const onSaveRef = useRef(onSave);

    useEffect(() => {
        onChangeRef.current = onChange;
    }, [onChange]);

    useEffect(() => {
        onBlurRef.current = onBlur;
    }, [onBlur]);

    useEffect(() => {
        onSaveRef.current = onSave;
    }, [onSave]);

    useEffect(() => {
        if (!containerRef.current) {
            return;
        }

        const startState = EditorState.create({
            doc: value,

            extensions: [
                lineNumbers(),
                lintGutter(),
                foldGutter(),

                highlightActiveLine(),
                highlightActiveLineGutter(),
                drawSelection(),

                history(),
                indentOnInput(),
                bracketMatching(),

                syntaxHighlighting(defaultHighlightStyle, {
                    fallback: true
                }),

                getLanguageExtension(language),

                linter(
                    async view => {
                        return validate(language, view.state.doc.toString());
                    },
                    {
                        delay: 300
                    }
                ),

                keymap.of([
                    {
                        key: "Mod-s",
                        preventDefault: true,
                        run: () => {
                            onSaveRef.current?.();
                            return true;
                        }
                    },
                    indentWithTab,
                    ...defaultKeymap,
                    ...historyKeymap
                ]),

                EditorView.lineWrapping,

                EditorView.updateListener.of(update => {
                    if (update.docChanged) {
                        onChangeRef.current(update.state.doc.toString());
                    }

                    if (update.focusChanged && !update.view.hasFocus) {
                        onBlurRef.current?.();
                    }
                }),

                EditorView.theme({
                    "&": {
                        height: "100%"
                    },

                    ".cm-scroller": {
                        overflow: "auto"
                    }
                })
            ]
        });

        const view = new EditorView({
            state: startState,
            parent: containerRef.current
        });

        editorRef.current = view;

        return () => {
            editorRef.current = null;
            view.destroy();
        };
        // `value` solo es el texto inicial: sus cambios los aplica el efecto de abajo, sin volver a crear el editor.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [language]);

    useEffect(() => {
        const view = editorRef.current;

        if (!view) {
            return;
        }

        const currentValue = view.state.doc.toString();

        if (currentValue === value) {
            return;
        }

        view.dispatch({
            changes: {
                from: 0,
                to: currentValue.length,
                insert: value
            }
        });
    }, [value]);

    return (
        <div
            ref={containerRef}
            className="code-editor"
            data-language={language}
        />
    );
}
