// src/components/Chat/ChatConnectionSection.tsx

import { Link2, ShieldCheck } from "lucide-react";
import { Link } from "react-router";
import { useState } from "react";

import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import { t } from "@wavyn/core/i18n";
import { usePanelVariant } from "@/components/Panel/PanelVariant";
import PlatformConnectionList from "@/components/StreamElements/PlatformConnectionStatus";
import WidgetModerationModal from "@/components/StreamElements/WidgetModerationModal";

import useApplicationStatus from "@/hooks/useApplicationStatus";

/**
 * Estado de cada plataforma en los paneles de chat (usuario, cuenta, realtime y
 * moderación), con acceso al modal de moderación y a las conexiones del dashboard.
 */
export default function ChatConnectionSection() {
    const { status } = useApplicationStatus();
    const variant = usePanelVariant();

    const [moderationOpen, setModerationOpen] = useState(false);

    // Alguna plataforma sin cuenta o sin realtime: el acceso al dashboard se resalta.
    const disconnected = status
        ? Object.values(status.streamElements).some(platform => !platform.connected || !platform.realtime.connected)
        : false;

    return (
        <>
            <PanelSection
                title={t("app.chatConnectionSection.connections")}
                tutorial="connections"
                actions={
                    <>
                        <button
                            type="button"
                            className="panel-button"
                            onClick={() => setModerationOpen(true)}
                        >
                            <ShieldCheck size={14} />
                            {t("app.chatConnectionSection.moderation")}
                        </button>

                        {/*
                         * Los paneles suelen usarse como dock (p. ej. en OBS): ahí el dashboard
                         * se abre en otra pestaña para no sustituir el panel.
                         */}
                        <Link
                            to="/dashboard"
                            target={variant === "page" ? undefined : "_blank"}
                            className={`panel-button ${disconnected ? "panel-button--primary" : ""}`}
                            title={
                                disconnected
                                    ? t("app.chatConnectionSection.somePlatformsAreDisconnectedSetThem")
                                    : t("app.chatConnectionSection.setUpTheConnectionsOnThe")
                            }
                        >
                            <Link2 size={14} />
                            {t("app.chatConnectionSection.setUpConnections")}
                        </Link>
                    </>
                }
            >
                <PlatformConnectionList />
            </PanelSection>

            <WidgetModerationModal
                open={moderationOpen}
                onClose={() => setModerationOpen(false)}
                status={status}
            />
        </>
    );
}
