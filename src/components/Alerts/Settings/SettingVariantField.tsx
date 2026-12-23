// src/components/Alerts/Settings/SettingVariantField.tsx

import { Copy, Plus, Trash2 } from "lucide-react";

import SettingField from "@/components/Alerts/Settings/SettingField";
import { PanelField, SwitchField } from "@wavyn/core/components/Panel/Fields";
import Select from "@wavyn/core/components/ui/Select";

import type { SettingVariantFieldProps } from "@/shared/settings/SettingVariantFieldProps";

export default function SettingVariantField({
    rule,
    variants,
    selectedVariantId,
    threshold,
    minimumThreshold,
    condition,
    enabled,
    onVariantChange,
    onThresholdChange,
    onConditionChange,
    onEnabledChange,
    onCreate,
    onDuplicate,
    onRemove
}: Readonly<SettingVariantFieldProps>) {
    const selector = rule.selector;

    /** "Tier 1 · 3 Meses+", "Hidratarse (500 puntos) · 0 Puntos+", "... (sin alerta)". */
    const variantLabel = (variant: SettingVariantFieldProps["variants"][number]) => {
        if (variant.id === "default") {
            return "Predeterminada";
        }

        const condition = selector
            ? `${selector.options.find(option => option.value === (variant.conditions?.[selector.field] ?? "all"))?.label ?? selector.options[0]?.label ?? ""} · `
            : "";

        const disabled = variant.enabled === false ? " (sin alerta)" : "";

        // Sin umbral, la variante es solo su selector ("Hidratarse (500 puntos)").
        if (rule.withoutThreshold) {
            return `${condition.replace(/ · $/, "")}${disabled}`;
        }

        return `${condition}${variant.threshold} ${rule.label}+${disabled}`;
    };

    return (
        <div className="setting-variant-field">
            <PanelField description="Selecciona la variante que deseas editar.">
                <Select
                    value={selectedVariantId}
                    options={variants.map(variant => ({ value: variant.id, label: variantLabel(variant) }))}
                    onChange={onVariantChange}
                />
            </PanelField>

            {rule.selector && (
                <SettingField
                    label={`Aplicar a ${rule.selector.label.toLowerCase()}`}
                    description={rule.selector.description}
                    type="select"
                    options={rule.selector.options}
                    disabled={selectedVariantId === "default"}
                    value={condition}
                    onChange={onConditionChange}
                />
            )}

            {!rule.withoutThreshold && (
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
            )}

            {/* Una variante puede quedarse sin alerta (p. ej. una recompensa concreta) aunque la alerta esté activada. */}
            {selectedVariantId !== "default" && (
                <SwitchField
                    label="Mostrar alerta en esta variante"
                    value={enabled}
                    defaultValue={true}
                    onChange={onEnabledChange}
                />
            )}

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
