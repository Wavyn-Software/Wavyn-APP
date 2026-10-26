// src/components/Chat/ClearChatButton.tsx

"use client";

import { Broom } from "lucide-react";

import { useToast } from "@/core/toast/ToastContext";

export default function ClearChatButton({ onClear }: Readonly<{ onClear: () => void }>) {
    const { success } = useToast();

    function clear() {
        onClear();

        success({
            title: "Chat limpiado",
            message: "Se han eliminado los mensajes de los overlays de chat.",
            duration: 3000
        });
    }

    return (
        <button
            type="button"
            className="panel-danger-action"
            onClick={clear}
        >
            <Broom size={16} />

            <span className="panel-danger-action__text">
                <strong>Limpiar chat</strong>
                <small>Esto no elimina los mensajes del stream, solo del overlay.</small>
            </span>
        </button>
    );
}
