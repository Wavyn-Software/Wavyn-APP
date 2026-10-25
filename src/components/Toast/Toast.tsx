// src/components/Toast/Toast.tsx

"use client";

import { AlertCircle, CheckCircle2, Info, LoaderCircle, TriangleAlert, X } from "lucide-react";

export type ToastType = "success" | "error" | "warning" | "info";

export interface ToastData {
    id: string;

    type: ToastType;

    title: string;

    message?: string;

    duration?: number;

    /** Muestra un spinner en lugar del icono. */
    loading?: boolean;
}

interface Props {
    toast: ToastData;

    onClose(id: string): void;
}

const icons = {
    success: CheckCircle2,
    error: AlertCircle,
    warning: TriangleAlert,
    info: Info
};

export default function Toast({ toast, onClose }: Readonly<Props>) {
    const Icon = toast.loading ? LoaderCircle : icons[toast.type];

    return (
        <div className={`toast toast--${toast.type}`}>
            <div className="toast-icon">
                <Icon
                    size={18}
                    className={toast.loading ? "toast-spinner" : undefined}
                />
            </div>

            <div className="toast-content">
                <strong>{toast.title}</strong>

                {toast.message && <span>{toast.message}</span>}
            </div>

            <button
                type="button"
                className="toast-close"
                aria-label="Cerrar notificación"
                onClick={() => onClose(toast.id)}
            >
                <X size={15} />
            </button>
        </div>
    );
}
