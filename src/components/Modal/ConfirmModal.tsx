// src/components/Modal/ConfirmModal.tsx

"use client";

interface Props {
    open: boolean;

    title: string;

    message: string;

    confirmText?: string;

    cancelText?: string;

    loading?: boolean;

    onConfirm(): void;

    onCancel(): void;
}

export default function ConfirmModal({
    open,
    title,
    message,
    confirmText = "Eliminar",
    cancelText = "Cancelar",
    loading = false,
    onConfirm,
    onCancel
}: Readonly<Props>) {
    if (!open) {
        return null;
    }

    return (
        <div
            className="confirm-modal"
            role="presentation"
            onMouseDown={event => {
                if (event.target === event.currentTarget) {
                    onCancel();
                }
            }}
        >
            <div
                className="confirm-modal-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="confirm-modal-title"
            >
                <div className="confirm-modal-header">
                    <h2 id="confirm-modal-title">{title}</h2>
                </div>

                <div className="confirm-modal-content">
                    <p>{message}</p>
                </div>

                <div className="confirm-modal-actions">
                    <button
                        type="button"
                        className="confirm-modal-cancel"
                        disabled={loading}
                        onClick={onCancel}
                    >
                        {cancelText}
                    </button>

                    <button
                        type="button"
                        className="confirm-modal-confirm"
                        disabled={loading}
                        onClick={onConfirm}
                    >
                        {loading ? "Eliminando..." : confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
}
