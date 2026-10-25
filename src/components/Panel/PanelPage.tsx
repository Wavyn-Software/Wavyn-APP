// src/components/Panel/PanelPage.tsx

"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import AutosaveStatus from "@/components/Autosave/AutosaveStatus";
import Loading from "@/components/Panel/Loading";

import useAutosaveStatus from "@/hooks/useAutosaveStatus";

interface Props {
    icon: LucideIcon;
    title: string;
    /** Muestra el estado de autoguardado cuando se indica. */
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
    const autosaveStatus = useAutosaveStatus(saving ?? false);

    return (
        <main className={`panel ${className ?? ""}`}>
            <header className="panel__header">
                <div className="panel__title">
                    <span className="panel__title-icon">
                        <Icon size={16} />
                    </span>

                    <h1>{title}</h1>
                </div>

                <div className="panel__actions">
                    {saving !== undefined && <AutosaveStatus status={autosaveStatus} />}

                    {actions}
                </div>
            </header>

            {loading ? (
                <Loading message="Cargando configuración..." />
            ) : (
                <>
                    {toolbar}

                    {fluid ? children : <div className="panel__body">{children}</div>}
                </>
            )}
        </main>
    );
}
