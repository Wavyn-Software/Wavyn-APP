// src/components/Layout/NotFoundPage.tsx

import { ArrowLeft, House } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { t } from "@wavyn/core/i18n";

/**
 * Página de error 404. Sin proveedores: también la usa el ErrorBoundary de src/root.tsx.
 */
export default function NotFoundPage() {
    const { pathname, key } = useLocation();
    const navigate = useNavigate();
    const [canGoBack, setCanGoBack] = useState(false);

    // Solo hay a dónde volver si antes se ha visto otra página de la aplicación en esta ventana.
    useEffect(() => {
        const { navigation } = window as Window & { navigation?: { canGoBack: boolean } };

        setCanGoBack(navigation?.canGoBack ?? false);
    }, [key]);

    return (
        <main className="not-found">
            <img
                className="not-found__logo"
                src="/Wavyn-APP.png"
                alt=""
            />

            <p className="not-found__code">404</p>

            <h1>{t("app.notFoundPage.pageNotFound")}</h1>

            <p className="not-found__description">{t("app.notFoundPage.thePageYouAreLookingFor")}</p>

            <code className="not-found__path">{pathname}</code>

            <div className="not-found__actions">
                {canGoBack && (
                    <button
                        type="button"
                        className="not-found__button"
                        onClick={() => void navigate(-1)}
                    >
                        <ArrowLeft size={15} />
                        {t("app.notFoundPage.goBack")}
                    </button>
                )}

                <Link
                    to="/"
                    className="not-found__button not-found__button--primary"
                >
                    <House size={15} />
                    {t("app.notFoundPage.goToTheHomePage")}
                </Link>
            </div>
        </main>
    );
}
