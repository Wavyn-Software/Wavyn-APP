// src/components/CodeEditor/validators.ts

import { parse } from "acorn";
import * as csstree from "css-tree";
import { type Diagnostic } from "@codemirror/lint";
import { HtmlValidate } from "html-validate/browser";

import { t } from "@wavyn/core/i18n";

const htmlValidator = new HtmlValidate({
    extends: ["html-validate:recommended"]
});

export type CodeEditorLanguage = "html" | "css" | "javascript";

export function validateJavaScript(code: string): Diagnostic[] {
    try {
        parse(code, {
            ecmaVersion: "latest",
            sourceType: "script"
        });

        return [];
    } catch (error) {
        if (!(error instanceof SyntaxError)) {
            return [];
        }

        const position = getErrorPosition(code, error);

        return [
            {
                from: position.from,
                to: position.to,
                severity: "error",
                message: error.message
            }
        ];
    }
}

export function validateCss(code: string): Diagnostic[] {
    if (!code.trim()) {
        return [];
    }

    const diagnostics: Diagnostic[] = [];

    // ---------------------------------------------
    // 1. Comprobar llaves
    // ---------------------------------------------

    const braceError = validateCssBraces(code);

    if (braceError) {
        diagnostics.push(braceError);
    }

    // ---------------------------------------------
    // 2. Validación sintáctica con css-tree
    // ---------------------------------------------

    try {
        csstree.parse(code, {
            context: "stylesheet"
        });
    } catch (error) {
        if (error instanceof Error) {
            const cssError = error as Error & {
                offset?: number;
            };

            const offset = typeof cssError.offset === "number" ? cssError.offset : Math.max(code.length - 1, 0);

            diagnostics.push({
                from: offset,
                to: Math.min(offset + 1, code.length),
                severity: "error",
                message: cssError.message
            });
        }

        return diagnostics;
    }

    // ---------------------------------------------
    // 3. Propiedades CSS desconocidas
    // ---------------------------------------------

    diagnostics.push(...validateCssProperties(code));

    return diagnostics;
}

function validateCssProperties(code: string): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];

    try {
        const ast = csstree.parse(code, {
            context: "stylesheet",
            positions: true
        });

        csstree.walk(ast, {
            visit: "Declaration",
            enter(node) {
                if (node.type !== "Declaration" || !node.loc) {
                    return;
                }

                const property = node.property;

                // Custom properties:
                // --mi-variable: ...
                if (property.startsWith("--")) {
                    return;
                }

                const normalizedProperty = property.toLowerCase();

                if (!isKnownCssProperty(normalizedProperty)) {
                    diagnostics.push({
                        from: node.loc.start.offset,
                        to: node.loc.end.offset,
                        severity: "error",
                        message: t("app.validators.unknownCSSProperty", { property })
                    });
                }
            }
        });
    } catch {
        // La sintaxis ya se valida anteriormente.
    }

    return diagnostics;
}

function isKnownCssProperty(property: string): boolean {
    return CSS_PROPERTIES.has(property);
}

const CSS_PROPERTIES = new Set([
    "accent-color",
    "align-content",
    "align-items",
    "align-self",
    "all",
    "animation",
    "animation-delay",
    "animation-direction",
    "animation-duration",
    "animation-fill-mode",
    "animation-iteration-count",
    "animation-name",
    "animation-play-state",
    "animation-timing-function",
    "appearance",
    "aspect-ratio",
    "backdrop-filter",
    "backface-visibility",
    "background",
    "background-attachment",
    "background-blend-mode",
    "background-clip",
    "background-color",
    "background-image",
    "background-origin",
    "background-position",
    "background-repeat",
    "background-size",
    "border",
    "border-bottom",
    "border-bottom-color",
    "border-bottom-left-radius",
    "border-bottom-right-radius",
    "border-bottom-style",
    "border-bottom-width",
    "border-collapse",
    "border-color",
    "border-left",
    "border-left-color",
    "border-left-style",
    "border-left-width",
    "border-radius",
    "border-right",
    "border-right-color",
    "border-right-style",
    "border-right-width",
    "border-spacing",
    "border-style",
    "border-top",
    "border-top-color",
    "border-top-left-radius",
    "border-top-right-radius",
    "border-top-style",
    "border-top-width",
    "border-width",
    "bottom",
    "box-shadow",
    "box-sizing",
    "break-after",
    "break-before",
    "break-inside",
    "caption-side",
    "caret-color",
    "clear",
    "clip",
    "clip-path",
    "color",
    "column-count",
    "column-gap",
    "column-rule",
    "column-rule-color",
    "column-rule-style",
    "column-rule-width",
    "column-span",
    "column-width",
    "columns",
    "content",
    "cursor",
    "direction",
    "display",
    "empty-cells",
    "filter",
    "flex",
    "flex-basis",
    "flex-direction",
    "flex-flow",
    "flex-grow",
    "flex-shrink",
    "flex-wrap",
    "float",
    "font",
    "font-family",
    "font-feature-settings",
    "font-size",
    "font-style",
    "font-variant",
    "font-weight",
    "gap",
    "grid",
    "grid-area",
    "grid-auto-columns",
    "grid-auto-flow",
    "grid-auto-rows",
    "grid-column",
    "grid-column-end",
    "grid-column-start",
    "grid-gap",
    "grid-row",
    "grid-row-end",
    "grid-row-start",
    "grid-template",
    "grid-template-areas",
    "grid-template-columns",
    "grid-template-rows",
    "height",
    "hyphens",
    "inset",
    "inset-block",
    "inset-block-end",
    "inset-block-start",
    "inset-inline",
    "inset-inline-end",
    "inset-inline-start",
    "justify-content",
    "justify-items",
    "justify-self",
    "left",
    "letter-spacing",
    "line-height",
    "list-style",
    "list-style-image",
    "list-style-position",
    "list-style-type",
    "margin",
    "margin-block",
    "margin-block-end",
    "margin-block-start",
    "margin-bottom",
    "margin-inline",
    "margin-inline-end",
    "margin-inline-start",
    "margin-left",
    "margin-right",
    "margin-top",
    "max-height",
    "max-width",
    "min-height",
    "min-width",
    "object-fit",
    "object-position",
    "opacity",
    "order",
    "outline",
    "outline-color",
    "outline-offset",
    "outline-style",
    "outline-width",
    "overflow",
    "overflow-anchor",
    "overflow-wrap",
    "overflow-x",
    "overflow-y",
    "padding",
    "padding-block",
    "padding-block-end",
    "padding-block-start",
    "padding-bottom",
    "padding-inline",
    "padding-inline-end",
    "padding-inline-start",
    "padding-left",
    "padding-right",
    "padding-top",
    "perspective",
    "pointer-events",
    "position",
    "resize",
    "right",
    "scroll-behavior",
    "scroll-margin",
    "scroll-padding",
    "text-align",
    "text-decoration",
    "text-decoration-color",
    "text-decoration-line",
    "text-decoration-style",
    "text-indent",
    "text-overflow",
    "text-shadow",
    "text-transform",
    "text-wrap",
    "top",
    "transform",
    "transform-origin",
    "transition",
    "transition-delay",
    "transition-duration",
    "transition-property",
    "transition-timing-function",
    "unicode-bidi",
    "user-select",
    "vertical-align",
    "visibility",
    "white-space",
    "width",
    "word-break",
    "word-spacing",
    "word-wrap",
    "z-index"
]);

function validateCssBraces(code: string): Diagnostic | null {
    const stack: number[] = [];

    let inString: string | null = null;
    let escaped = false;

    for (let index = 0; index < code.length; index++) {
        const char = code[index];

        // -----------------------------------------
        // Strings
        // -----------------------------------------

        if (inString) {
            if (escaped) {
                escaped = false;
                continue;
            }

            if (char === "\\") {
                escaped = true;
                continue;
            }

            if (char === inString) {
                inString = null;
            }

            continue;
        }

        if (char === '"' || char === "'") {
            inString = char;
            continue;
        }

        // -----------------------------------------
        // Llaves
        // -----------------------------------------

        if (char === "{") {
            stack.push(index);
            continue;
        }

        if (char === "}") {
            if (stack.length === 0) {
                return {
                    from: index,
                    to: Math.min(index + 1, code.length),
                    severity: "error",
                    message: t("app.validators.unexpectedClosingBrace")
                };
            }

            stack.pop();
        }
    }

    // ---------------------------------------------
    // Faltan llaves de cierre
    // ---------------------------------------------

    if (stack.length > 0) {
        const openingBrace = stack[stack.length - 1];

        return {
            from: openingBrace,
            to: Math.min(openingBrace + 1, code.length),
            severity: "error",
            message: t("app.validators.missingAClosingBrace")
        };
    }

    return null;
}

export async function validateHtml(code: string): Promise<Diagnostic[]> {
    if (!code.trim()) {
        return [];
    }

    const result = await htmlValidator.validateString(code, "starting-soon.html");

    const diagnostics: Diagnostic[] = [];

    for (const message of result.results[0]?.messages ?? []) {
        const line = message.line;
        const column = message.column;

        const offset = getOffset(code, line, column);

        diagnostics.push({
            from: offset,
            to: Math.min(offset + 1, code.length),
            severity: message.severity === 2 ? "error" : "warning",
            message: message.message
        });
    }

    return diagnostics;
}

function getErrorPosition(
    code: string,
    error: SyntaxError
): {
    from: number;
    to: number;
} {
    const position = getErrorOffset(code, error);

    return {
        from: position,
        to: Math.min(position + 1, code.length)
    };
}

function getErrorOffset(code: string, error: SyntaxError): number {
    const match = error.message.match(/position\s+(\d+)/);

    if (match) {
        return Number(match[1]);
    }

    return Math.max(code.length - 1, 0);
}

function getOffset(code: string, line: number, column: number): number {
    const lines = code.split("\n");

    let offset = 0;

    for (let index = 0; index < line - 1; index++) {
        offset += lines[index]?.length ?? 0;

        offset += 1;
    }

    return offset + Math.max(column - 1, 0);
}
