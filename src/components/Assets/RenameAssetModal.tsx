// src/components/Assets/RenameAssetModal.tsx

"use client";

import { useEffect, useState } from "react";

interface Props {
    open: boolean;

    title?: string;

    value: string;

    loading?: boolean;

    onCancel(): void;

    onConfirm(name: string): void;
}

export default function RenameAssetModal({
    open,
    title = "Renombrar archivo",
    value,
    loading = false,
    onCancel,
    onConfirm
}: Readonly<Props>) {
    const [name, setName] = useState("");

    useEffect(() => {
        if (!open) {
            return;
        }

        const dot = value.lastIndexOf(".");

        if (dot > 0) {
            setName(value.substring(0, dot));
        } else {
            setName(value);
        }
    }, [open, value]);

    if (!open) {
        return null;
    }

    function handleConfirm() {
        const trimmed = name.trim();

        if (!trimmed) {
            return;
        }

        const dot = value.lastIndexOf(".");

        const extension = dot > 0 ? value.substring(dot) : "";

        onConfirm(`${trimmed}${extension}`);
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
                aria-labelledby="rename-modal-title"
            >
                <div className="confirm-modal-header">
                    <h2 id="rename-modal-title">{title}</h2>
                </div>

                <div className="confirm-modal-content">
                    <label className="confirm-modal-input">
                        <span>Nombre</span>

                        <input
                            autoFocus
                            type="text"
                            value={name}
                            disabled={loading}
                            onChange={event => setName(event.target.value)}
                            onKeyDown={event => {
                                if (event.key === "Enter") {
                                    handleConfirm();
                                }
                            }}
                        />
                    </label>
                </div>

                <div className="confirm-modal-actions">
                    <button
                        type="button"
                        className="confirm-modal-cancel"
                        disabled={loading}
                        onClick={onCancel}
                    >
                        Cancelar
                    </button>

                    <button
                        type="button"
                        className="confirm-modal-confirm"
                        disabled={loading || name.trim() === ""}
                        onClick={handleConfirm}
                    >
                        {loading ? "Guardando..." : "Guardar"}
                    </button>
                </div>
            </div>
        </div>
    );
}
