// src/components/Alerts/AlertVariantSelector.tsx

"use client";
import { Copy, Plus, Trash2 } from "lucide-react";

import type { AlertSettingsVariant } from "@/shared/models/AlertSettingsVariant";

interface AlertVariantSelectorProps {
    variants: AlertSettingsVariant[];

    selectedVariantId: string;

    onChange(id: string): void;

    onCreate(): void;

    onDuplicate(): void;

    onRemove(): void;
}

export default function AlertVariantSelector({
    variants,
    selectedVariantId,
    onChange,
    onCreate,
    onDuplicate,
    onRemove
}: Readonly<AlertVariantSelectorProps>) {
    return (
        <div className="alert-variant-selector">
            <div className="alert-editor-group">
                <div className="alert-editor-group-header">
                    <h3>Variante</h3>
                </div>

                <div className="alert-editor-row">
                    <label className="alert-editor-field">
                        <span>Seleccionar variante</span>

                        <select
                            className="form-select"
                            value={selectedVariantId}
                            onChange={event => onChange(event.target.value)}
                        >
                            {variants.map(variant => (
                                <option
                                    key={variant.id}
                                    value={variant.id}
                                >
                                    {variant.id === "default" ? "Predeterminada" : `${variant.threshold}+`}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>

                <div className="alert-variant-selector-actions">
                    <button
                        type="button"
                        title="Nueva variante"
                        onClick={onCreate}
                    >
                        <Plus size={16} />
                        <span>Nueva</span>
                    </button>

                    <button
                        type="button"
                        title="Duplicar variante"
                        onClick={onDuplicate}
                    >
                        <Copy size={16} />
                        <span>Duplicar</span>
                    </button>

                    <button
                        type="button"
                        title="Eliminar variante"
                        disabled={selectedVariantId === "default"}
                        onClick={onRemove}
                    >
                        <Trash2 size={16} />
                        <span>Eliminar</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
