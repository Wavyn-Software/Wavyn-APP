// src/components/Alerts/Settings/SettingVariantField.tsx

import { t } from "@wavyn/core/i18n";
import { Award, BellOff, Copy, Layers, Plus, Split, Star, Trash2 } from "lucide-react";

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
    canCreate,
    onCreate,
    onDuplicate,
    onRemove
}: Readonly<SettingVariantFieldProps>) {
    const selector = rule.selector;

    /** "Tier 1 · 3 Meses+", "Hidratarse (500 puntos) · 0 Puntos+", "... (sin alerta)". */
    const variantLabel = (variant: SettingVariantFieldProps["variants"][number]) => {
        if (variant.id === "default") {
            return rule.selector?.source === "rewards"
                ? t("app.settingVariantField.general")
                : t("app.settingVariantField.default");
        }

        const condition = selector
            ? `${selector.options.find(option => option.value === (variant.conditions?.[selector.field] ?? "all"))?.label ?? selector.options[0]?.label ?? ""} · `
            : "";

        const disabled = variant.enabled === false ? ` ${t("app.variants.noAlert")}` : "";

        // Sin umbral, la variante es solo su selector ("Hidratarse (500 puntos)").
        if (rule.withoutThreshold) {
            return `${condition.replace(/ · $/, "")}${disabled}`;
        }

        return `${condition}${variant.threshold} ${rule.label}+${disabled}`;
    };

    return (
        <div className="setting-variant-field">
            <PanelField description={t("app.settingVariantField.selectTheVariantYouWantTo")}>
                <Select
                    value={selectedVariantId}
                    options={variants.map(variant => ({
                        value: variant.id,
                        label: variantLabel(variant),
                        icon: variant.id === "default" ? Layers : variant.enabled === false ? BellOff : Split
                    }))}
                    onChange={onVariantChange}
                />
            </PanelField>

            {rule.selector && !(rule.selector.source === "rewards" && selectedVariantId === "default") && (
                <SettingField
                    label={t("app.settingVariantField.applyTo", { name: rule.selector.label.toLowerCase() })}
                    description={rule.selector.description}
                    type="select"
                    options={rule.selector.options.map(option => ({
                        ...option,
                        icon: option.value === "all" ? Layers : rule.selector?.source === "rewards" ? Award : Star
                    }))}
                    disabled={selectedVariantId === "default"}
                    value={condition}
                    onChange={onConditionChange}
                />
            )}

            {!rule.withoutThreshold && (
                <SettingField
                    label={t("app.settingVariantField.from", { label: rule.label })}
                    description={t("app.settingVariantField.minimumValueOfToUseThis", { name: rule.label.toLowerCase() })}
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
                    label={t("app.settingVariantField.showAlertInThisVariant")}
                    value={enabled}
                    defaultValue={true}
                    onChange={onEnabledChange}
                />
            )}

            <div className="setting-variant-field-actions">
                <button
                    type="button"
                    className="panel-button"
                    disabled={!canCreate}
                    onClick={onCreate}
                >
                    <Plus size={16} />
                    <span>{t("app.settingVariantField.new")}</span>
                </button>

                <button
                    type="button"
                    className="panel-button"
                    disabled={!canCreate}
                    onClick={onDuplicate}
                >
                    <Copy size={16} />
                    <span>{t("app.settingVariantField.duplicate")}</span>
                </button>

                <button
                    type="button"
                    className="panel-button panel-button--danger"
                    disabled={selectedVariantId === "default"}
                    onClick={onRemove}
                >
                    <Trash2 size={16} />
                    <span>{t("common.delete")}</span>
                </button>
            </div>
        </div>
    );
}
