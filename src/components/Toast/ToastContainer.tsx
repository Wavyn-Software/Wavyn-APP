// src/components/Toast/ToastContainer.tsx

"use client";

import Toast, { type ToastData } from "./Toast";

interface Props {
    toasts: ToastData[];

    onClose(id: string): void;
}

export default function ToastContainer({ toasts, onClose }: Readonly<Props>) {
    if (toasts.length === 0) {
        return null;
    }

    return (
        <div
            className="toast-container"
            aria-live="polite"
            aria-atomic="false"
        >
            {toasts.map(toast => (
                <Toast
                    key={toast.id}
                    toast={toast}
                    onClose={onClose}
                />
            ))}
        </div>
    );
}
