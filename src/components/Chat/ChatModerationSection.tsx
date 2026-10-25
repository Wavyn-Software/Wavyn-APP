// src/components/Chat/ChatModerationSection.tsx

"use client";

import { ShieldCheck } from "lucide-react";
import { useState } from "react";

import PanelSection from "@/components/Panel/PanelSection";
import WidgetModerationModal from "@/components/StreamElements/WidgetModerationModal";

import useApplicationStatus from "@/hooks/useApplicationStatus";

export default function ChatModerationSection() {
    const { status } = useApplicationStatus();

    const [open, setOpen] = useState(false);

    return (
        <>
            <PanelSection
                title="Widget de moderación"
                description="Configura el widget de moderación."
                actions={
                    <button
                        type="button"
                        className="panel-button"
                        onClick={() => setOpen(true)}
                    >
                        <ShieldCheck size={14} />
                        Configurar
                    </button>
                }
            />

            <WidgetModerationModal
                open={open}
                onClose={() => setOpen(false)}
                status={status}
            />
        </>
    );
}
