// src/components/Chat/ChatConnectionSection.tsx

"use client";

import { ShieldCheck } from "lucide-react";
import { useState } from "react";

import PanelSection from "@/components/Panel/PanelSection";
import PlatformConnectionGrid from "@/components/StreamElements/PlatformConnectionStatus";
import WidgetModerationModal from "@/components/StreamElements/WidgetModerationModal";

import useApplicationStatus from "@/hooks/useApplicationStatus";

/**
 * Estado de la cuenta y del realtime de cada plataforma en los paneles de chat.
 * Con `moderation`, añade el acceso a la configuración de la moderación.
 */
export default function ChatConnectionSection({ moderation = true }: Readonly<{ moderation?: boolean }>) {
    const { status } = useApplicationStatus();

    const [open, setOpen] = useState(false);

    return (
        <>
            <PanelSection
                title="Conexiones"
                description={
                    moderation
                        ? "Estado de cada plataforma. Conecta tus cuentas para moderar el chat y detectar los mensajes borrados."
                        : "Estado de la cuenta y del realtime de cada plataforma."
                }
                actions={
                    moderation && (
                        <button
                            type="button"
                            className="panel-button"
                            onClick={() => setOpen(true)}
                        >
                            <ShieldCheck size={14} />
                            Moderación
                        </button>
                    )
                }
            >
                <PlatformConnectionGrid />
            </PanelSection>

            {moderation && (
                <WidgetModerationModal
                    open={open}
                    onClose={() => setOpen(false)}
                    status={status}
                />
            )}
        </>
    );
}
