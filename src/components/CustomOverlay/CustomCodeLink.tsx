// src/components/CustomOverlay/CustomCodeLink.tsx

import { Code2 } from "lucide-react";
import { Link } from "react-router";

import { t } from "@wavyn/core/i18n";

/** Botón de la cabecera de un panel que abre el editor de su código personalizado (/custom/<overlay>). */
export default function CustomCodeLink({ overlay }: Readonly<{ overlay: string }>) {
    return (
        <Link
            to={`/custom/${overlay}`}
            className="panel-button"
            data-tutorial="code"
        >
            <Code2 size={14} />
            {t("app.customCodeLink.code")}
        </Link>
    );
}
