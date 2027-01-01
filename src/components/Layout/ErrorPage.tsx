// src/components/Layout/ErrorPage.tsx

import { Bug, House, RotateCw, TriangleAlert } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import { issueUrl } from "@wavyn/core/lib/project";

import { AppConfig } from "@/config/app";

/** Algo ha roto la página. Sin proveedores ni enlaces del router: pueden ser lo que ha fallado (src/root.tsx). */
export default function ErrorPage({ error }: Readonly<{ error: unknown }>) {
    const detail = error instanceof Error ? error.message : null;

    return (
        <main className="not-found not-found--error">
            <span className="not-found__icon">
                <TriangleAlert size={34} />
            </span>

            <h1>{t("error.title")}</h1>

            <p className="not-found__description">{t("error.message")}</p>

            {detail && <code className="not-found__path">{detail}</code>}

            <div className="not-found__actions">
                <a
                    className="not-found__button"
                    href={issueUrl("Wavyn-APP", "bug", AppConfig.version)}
                    target="_blank"
                    rel="noreferrer"
                >
                    <Bug size={15} />
                    {t("project.reportBug")}
                </a>

                <a
                    href="/"
                    className="not-found__button"
                >
                    <House size={15} />
                    {t("error.home")}
                </a>

                <button
                    type="button"
                    className="not-found__button not-found__button--primary"
                    onClick={() => window.location.reload()}
                >
                    <RotateCw size={15} />
                    {t("error.retry")}
                </button>
            </div>
        </main>
    );
}
