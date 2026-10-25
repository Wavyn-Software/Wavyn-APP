// src/app/(config)/layout.tsx

import { PanelVariantProvider } from "@/components/Panel/PanelVariant";

/**
 * Páginas de configuración de cada overlay: el mismo contenido que su panel,
 * pero mostrado como página de la aplicación (con `PageHeader`).
 */
export default function ConfigLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return <PanelVariantProvider variant="page">{children}</PanelVariantProvider>;
}
