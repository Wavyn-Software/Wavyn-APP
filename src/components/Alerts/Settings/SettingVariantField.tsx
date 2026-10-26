// src/components/Alerts/Settings/SettingVariantField.tsx

"use client";

import { Copy, Plus, Trash2 } from "lucide-react";

import SettingField from "@/components/Alerts/Settings/SettingField";
import { PanelField } from "@/components/Panel/Fields";
import Select from "@/components/ui/Select";

import type { SettingVariantFieldProps } from "@/shared/settings/SettingVariantFieldProps";

export default function SettingVariantField({
    rule,
    variants,
    selectedVariantId,
    threshold,
    minimumThreshold,
    condition,
    onVariantChange,
    onThresholdChange,
    onConditionChange,
    onCreate,
    onDuplicate,
    onRemove
}: Readonly<SettingVariantFieldProps>) {
    const selector = rule.selector;

    return (
        <div className="setting-variant-field">
            <PanelField description="Selecciona la variante que deseas editar.">
                <Select
                    value={selectedVariantId}
                    options={variants.map(variant => ({
                        value: variant.id,
                        label: variant.id === "default"
                            ? "Predeterminada"
                            : `${selector ? `${selector.options.find(option => option.value === (variant.conditions?.[selector.field] ?? "all"))?.label ?? "Todos los tiers"} · ` : ""}${variant.threshold} ${rule.label}+`
                    }))}
                    onChange={onVariantChange}
                />
            </PanelField>

            {rule.selector && (
                <SettingField
                    label={`Aplicar a ${rule.selector.label.toLowerCase()}`}
                    description="Limita esta variante a un tier concreto o aplícala a todos."
                    type="select"
                    options={rule.selector.options}
                    disabled={selectedVariantId === "default"}
                    value={condition}
                    onChange={onConditionChange}
                />
            )}

            <SettingField
                label={`A partir de ${rule.label}`}
                description={`Valor mínimo de ${rule.label.toLowerCase()} para utilizar esta variante.`}
                type="number"
                min={rule.min || minimumThreshold}
                step={rule.step}
                disabled={selectedVariantId === "default"}
                value={String(threshold)}
                onChange={value => onThresholdChange(Number(value))}
            />

            <div className="setting-variant-field-actions">
                <button
                    type="button"
                    className="panel-button"
                    onClick={onCreate}
                >
                    <Plus size={16} />
                    <span>Nueva</span>
                </button>

                <button
                    type="button"
                    className="panel-button"
                    onClick={onDuplicate}
                >
                    <Copy size={16} />
                    <span>Duplicar</span>
                </button>

                <button
                    type="button"
                    className="panel-button panel-button--danger"
                    disabled={selectedVariantId === "default"}
                    onClick={onRemove}
                >
                    <Trash2 size={16} />
                    <span>Eliminar</span>
                </button>
            </div>
        </div>
    );
}
