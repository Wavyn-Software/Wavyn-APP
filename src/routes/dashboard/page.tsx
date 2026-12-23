// src/routes/dashboard/page.tsx
import ConnectionsOverview from "@/components/Dashboard/ConnectionsOverview";
import PageHeader from "@wavyn/core/components/Layout/PageHeader";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import WidgetModerationModal from "@/components/StreamElements/WidgetModerationModal";

import useApplicationStatus from "@/hooks/useApplicationStatus";

/**
 * Dashboard: estado de las conexiones y moderación de cada plataforma.
 * La configuración y el estado de las alertas están en /config/alerts.
 */
export default function Dashboard() {
    const { status } = useApplicationStatus();

    return (
        <main className="dashboard">
            <PageHeader
                title="Dashboard"
                subtitle="Supervisa las conexiones y la moderación de cada plataforma."
            />

            <PanelSection
                title="Conexiones"
                description="Estado de la aplicación y de la conexión con StreamElements de cada plataforma."
                className="dashboard-connections-section"
            >
                <ConnectionsOverview />
            </PanelSection>

            <PanelSection
                title="Moderación"
                description="Conecta tus cuentas para moderar el chat y detectar los mensajes borrados."
                className="dashboard-moderation"
            >
                <WidgetModerationModal
                    inline
                    status={status}
                />
            </PanelSection>
        </main>
    );
}
