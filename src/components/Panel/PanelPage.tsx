// src/components/Panel/PanelPage.tsx

"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import PageHeader from "@/components/Page/PageHeader";
import { usePanelVariant } from "@/components/Panel/PanelVariant";
import { PanelSkeleton } from "@/components/Panel/Skeleton";

import useAutosaveToast from "@/hooks/useAutosaveToast";

interface Props {
    icon: LucideIcon;
    title: string;
    /** Muestra el estado del autoguardado (como toast) cuando se indica. */
    saving?: boolean;
    loading?: boolean;
    /** Botones adicionales a la derecha de la cabecera. */
    actions?: ReactNode;
    /** Contenido fijo entre la cabecera y el área desplazable. */
    toolbar?: ReactNode;
    /** Sin área desplazable ni ancho máximo: el contenido ocupa todo el panel. */
    fluid?: boolean;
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
    saving,
    loading = false,
    actions,
    toolbar,
    fluid = false,
    className,
    children
}: Readonly<Props>) {
    useAutosaveToast(saving ?? false);
    const variant = usePanelVariant();

    const headerActions = actions;

    return (
        <main className={`panel ${variant === "page" ? "panel--page" : ""} ${className ?? ""}`}>
            {variant === "page" ? (
                <div className="panel__page-header">
                    <PageHeader
                        title={title}
                        actions={headerActions}
                    />
                </div>
            ) : (
                <header className="panel__header">
                    <div className="panel__title">
                        <span className="panel__title-icon">
                            <Icon size={16} />
                        </span>

                        <h1>{title}</h1>
                    </div>

                    <div className="panel__actions">{headerActions}</div>
                </header>
            )}

            {loading ? (
                <div className="panel__body">
                    <PanelSkeleton />
                </div>
            ) : (
                <>
                    {toolbar}

                    {fluid ? children : <div className="panel__body">{children}</div>}
                </>
            )}
        </main>
    );
}
