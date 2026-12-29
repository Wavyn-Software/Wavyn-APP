// src/routes/dashboard/page.tsx
import { t } from "@wavyn/core/i18n";
import ConnectionsOverview from "@/components/Dashboard/ConnectionsOverview";
import PageHeader from "@wavyn/core/components/Layout/PageHeader";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import WidgetModerationModal from "@/components/StreamElements/WidgetModerationModal";

import useApplicationStatus from "@/hooks/useApplicationStatus";
import { TUTORIALS } from "@/lib/tutorials";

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
                subtitle={t("app.dashboard.monitorTheConnectionsAndModerationOf")}
                tutorial={TUTORIALS.dashboard}
            />

            <PanelSection
                title={t("app.chatConnectionSection.connections")}
                description={t("app.dashboard.statusOfTheApplicationAndOf")}
                className="dashboard-connections-section"
            >
                <ConnectionsOverview />
            </PanelSection>

            <PanelSection
                title={t("app.chatConnectionSection.moderation")}
                description={t("app.dashboard.connectYourAccountsToModerateThe")}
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
