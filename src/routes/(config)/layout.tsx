// src/routes/(config)/layout.tsx

import { Outlet } from "react-router";

import { PanelVariantProvider } from "@/components/Panel/PanelVariant";

/**
 * Páginas de configuración de cada overlay: el mismo contenido que su panel,
 * pero mostrado como página de la aplicación (con `PageHeader`).
 */
export default function ConfigLayout() {
    return (
        <PanelVariantProvider variant="page">
            <Outlet />
        </PanelVariantProvider>
    );
}
