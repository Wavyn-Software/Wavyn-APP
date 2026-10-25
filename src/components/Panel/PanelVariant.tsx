// src/components/Panel/PanelVariant.tsx

"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Cómo se muestra un panel:
 * - "panel": compacto, para incrustarlo como dock (p. ej. en OBS).
 * - "page": como página de la aplicación, con `PageHeader` y enlace al inicio.
 */
export type PanelVariant = "panel" | "page";

const PanelVariantContext = createContext<PanelVariant>("panel");

export function PanelVariantProvider({ variant, children }: Readonly<{ variant: PanelVariant; children: ReactNode }>) {
    return <PanelVariantContext.Provider value={variant}>{children}</PanelVariantContext.Provider>;
}

export function usePanelVariant() {
    return useContext(PanelVariantContext);
}
