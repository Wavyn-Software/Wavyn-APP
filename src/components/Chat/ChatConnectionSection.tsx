// src/components/Chat/ChatConnectionSection.tsx

"use client";

import { Link2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import PanelSection from "@/components/Panel/PanelSection";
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
                title="Conexiones"
                actions={
                    <>
                        <button
                            type="button"
                            className="panel-button"
                            onClick={() => setModerationOpen(true)}
                        >
                            <ShieldCheck size={14} />
                            Moderación
                        </button>

                        {/*
                         * Los paneles suelen usarse como dock (p. ej. en OBS): ahí el dashboard
                         * se abre en otra pestaña para no sustituir el panel.
                         */}
                        <Link
                            href="/dashboard"
                            target={variant === "page" ? undefined : "_blank"}
                            className={`panel-button ${disconnected ? "panel-button--primary" : ""}`}
                            title={
                                disconnected
                                    ? "Hay plataformas desconectadas: configúralas en el dashboard"
                                    : "Configurar las conexiones en el dashboard"
                            }
                        >
                            <Link2 size={14} />
                            Configurar conexiones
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
