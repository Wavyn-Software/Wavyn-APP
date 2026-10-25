// src/components/Chat/ClearChatButton.tsx

"use client";

import { Broom } from "lucide-react";

export default function ClearChatButton({ onClear }: Readonly<{ onClear: () => void }>) {
    return (
        <button
            type="button"
            className="panel-danger-action"
            onClick={onClear}
        >
            <Broom size={16} />

            <span className="panel-danger-action__text">
                <strong>Limpiar chat</strong>
                <small>Esto no elimina los mensajes del stream, solo del overlay.</small>
            </span>
        </button>
    );
}
