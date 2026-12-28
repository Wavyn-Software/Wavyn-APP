// src/components/Assets/RenameAssetModal.tsx

import { useState } from "react";

import { t } from "@wavyn/core/i18n";

interface Props {
    open: boolean;

    title?: string;

    value: string;

    loading?: boolean;

    onCancel(): void;

    onConfirm(name: string): void;
}

/** El diálogo solo existe mientras está abierto: cada vez empieza con el nombre actual del archivo. */
export default function RenameAssetModal({ open, ...props }: Readonly<Props>) {
    return open ? (
        <RenameAssetDialog
            key={props.value}
            {...props}
        />
    ) : null;
}

function RenameAssetDialog({
    title = t("app.renameAssetModal.renameFile"),
    value,
    loading = false,
    onCancel,
    onConfirm
}: Readonly<Omit<Props, "open">>) {
    const dot = value.lastIndexOf(".");
    const [name, setName] = useState(dot > 0 ? value.substring(0, dot) : value);

    function handleConfirm() {
        const trimmed = name.trim();

        if (!trimmed) {
            return;
        }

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
                        <span>{t("kickRewardsSection.name")}</span>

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
                        {t("common.cancel")}
                    </button>

                    <button
                        type="button"
                        className="confirm-modal-confirm"
                        disabled={loading || name.trim() === ""}
                        onClick={handleConfirm}
                    >
                        {loading ? t("streamInfoSection.saving") : t("kickRewardsSection.save")}
                    </button>
                </div>
            </div>
        </div>
    );
}
