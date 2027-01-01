// src/components/Panel/PanelPage.tsx

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import PageHeader from "@wavyn/core/components/Layout/PageHeader";
import type { TutorialDefinition } from "@wavyn/core/components/Tutorial/steps";
import Loading from "@wavyn/core/components/ui/Loading";
import { usePanelVariant } from "@/components/Panel/PanelVariant";
import { PanelSkeleton } from "@wavyn/core/components/ui/Skeleton";

import useAutosaveToast from "@/hooks/useAutosaveToast";

interface Props {
    icon: LucideIcon;
    title: string;
    /** Al lado del título; en pantallas estrechas, en el margen derecho de su fila. */
    titleExtra?: ReactNode;
    /** Muestra el estado del autoguardado (como toast) cuando se indica. */
    saving?: boolean;
    loading?: boolean;
    /**
     * Qué mostrar mientras carga: secciones vacías (por defecto) o, si se
     * indica un mensaje, `Loading` con ese texto (p. ej. en los editores de
     * código, cuya forma no se parece a unas secciones).
     */
    loadingMessage?: string;
    /** Botones adicionales a la derecha de la cabecera. */
    actions?: ReactNode;
    /** Contenido fijo entre la cabecera y el área desplazable. */
    toolbar?: ReactNode;
    /** Sin área desplazable ni ancho máximo: el contenido ocupa todo el panel. */
    fluid?: boolean;
    /** Solo en las páginas de configuración: en un panel de OBS estorbaría. */
    tutorial?: TutorialDefinition;
    className?: string;
    children?: ReactNode;
}

/**
 * Estructura común de todos los paneles: cabecera con título,
 * estado de guardado y acciones, y un cuerpo desplazable.
 *
 * En las páginas de configuración (variante "page") la cabecera es un
 * `PageHeader` con enlace al inicio, como el resto de páginas de la aplicación.
 */
export default function PanelPage({
    icon: Icon,
    title,
    titleExtra,
    saving,
    loading = false,
    loadingMessage,
    actions,
    toolbar,
    fluid = false,
    tutorial,
    className,
    children
}: Readonly<Props>) {
    useAutosaveToast(saving ?? false);
    const variant = usePanelVariant();

    const headerActions = actions;

    const loadingContent = loadingMessage ? (
        <Loading message={loadingMessage} />
    ) : (
        <div className="panel__body">
            <PanelSkeleton />
        </div>
    );

    return (
        <main className={`panel ${variant === "page" ? "panel--page" : ""} ${className ?? ""}`}>
            {variant === "page" ? (
                <div className="panel__page-header">
                    <PageHeader
                        title={title}
                        titleExtra={titleExtra}
                        actions={headerActions}
                        tutorial={tutorial}
                        tutorialReady={!loading}
                    />
                </div>
            ) : (
                <header className="panel__header">
                    <div className="panel__title">
                        <span className="panel__title-icon">
                            <Icon size={16} />
                        </span>

                        <h1>{title}</h1>

                        {titleExtra}
                    </div>

                    <div className="panel__actions">{headerActions}</div>
                </header>
            )}

            {loading ? (
                loadingContent
            ) : (
                <>
                    {toolbar}

                    {fluid ? children : <div className="panel__body">{children}</div>}
                </>
            )}
        </main>
    );
}
