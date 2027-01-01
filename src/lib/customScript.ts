// src/lib/customScript.ts

const VARIABLE = /^{{\s*([\w.-]+)\s*}}/;
const TEMPLATE_VARIABLE = /^\$?{{\s*([\w.-]+)\s*}}/;

/** Lee el dato de `data` al ejecutarse: nunca se escribe su valor en el código, que puede venir de un usuario. */
const reference = (path: string) =>
    `data${path
        .split(".")
        .map(part => `?.[${JSON.stringify(part)}]`)
        .join("")}`;

/**
 * Las variables `{{time_left}}` del JavaScript, como las del HTML: sueltas son el dato (`if ({{finished}})`), y dentro de
 * un texto, entre comillas o acentos graves, se pone su valor. El resto del código se deja igual.
 */
export function prepareScript(source: string) {
    if (!source.includes("{{")) return source;

    let output = "";
    let index = 0;
    /** Dónde se está: `code`, o la comilla del texto. Al volver de un `${...}`, con las llaves que tenía abiertas. */
    let state: "code" | '"' | "'" | "`" = "code";
    let depth = 0;
    const templates: number[] = [];

    const take = (length: number) => {
        output += source.slice(index, index + length);
        index += length;
    };

    while (index < source.length) {
        const rest = source.slice(index, index + 200);
        const char = source[index];

        if (state === "code") {
            const variable = VARIABLE.exec(rest);

            if (variable) {
                output += reference(variable[1]);
                index += variable[0].length;
            } else if (rest.startsWith("//") || rest.startsWith("/*")) {
                const end = rest[1] === "/" ? source.indexOf("\n", index) : source.indexOf("*/", index + 2) + 2;
                take((end > index + 1 ? end : source.length) - index);
            } else {
                if (char === '"' || char === "'" || char === "`") state = char;
                else if (char === "{") depth++;
                else if (char === "}") {
                    if (depth === 0 && templates.length > 0) {
                        depth = templates.pop() ?? 0;
                        state = "`";
                    } else depth--;
                }

                take(1);
            }

            continue;
        }

        const variable = (state === "`" ? TEMPLATE_VARIABLE : VARIABLE).exec(rest);

        if (variable) {
            const value = `${reference(variable[1])} ?? ""`;

            output += state === "`" ? `\${${value}}` : `${state}+(${value})+${state}`;
            index += variable[0].length;
        } else if (char === "\\") {
            take(2);
        } else if (state === "`" && rest.startsWith("${")) {
            templates.push(depth);
            depth = 0;
            state = "code";
            take(2);
        } else {
            // Una comilla sin cerrar (en una expresión regular) no pasa de su línea
            if (char === state || (char === "\n" && state !== "`")) state = "code";
            take(1);
        }
    }

    return output;
}
