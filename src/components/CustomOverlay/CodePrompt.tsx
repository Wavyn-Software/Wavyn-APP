// src/components/CustomOverlay/CodePrompt.tsx

import { Sparkles } from "lucide-react";

import CopyButton from "@wavyn/core/components/ui/CopyButton";
import { t } from "@wavyn/core/i18n";

interface Props {
    /** El texto que se copia (src/lib/customCodePrompt.ts). */
    prompt: string;
    /** De qué es el diseño. */
    description?: string;
}

/** Lo que recibe el código de un overlay, escrito como un prompt para pegarlo en una IA. */
export default function CodePrompt({ prompt, description }: Readonly<Props>) {
    return (
        <section
            className="code-prompt"
            data-tutorial="data"
        >
            <header className="code-prompt__header">
                <span className="code-prompt__icon">
                    <Sparkles size={18} />
                </span>

                <div className="code-prompt__heading">
                    <strong>{t("app.codePrompt.title")}</strong>
                    {description && <span>{description}</span>}
                    <span>{t("app.codePrompt.hint")}</span>
                </div>

                <CopyButton value={prompt}>{t("app.codePrompt.copy")}</CopyButton>
            </header>

            <pre
                className="code-prompt__text"
                // Se desplaza también con el teclado
                tabIndex={0}
                aria-label={t("app.codePrompt.title")}
            >
                {prompt}
            </pre>
        </section>
    );
}
