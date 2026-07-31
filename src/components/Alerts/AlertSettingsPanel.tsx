// src/components/Alerts/AlertSettingsPanel.tsx

"use client";
import AlertSection from "@/components/Alerts/AlertSection";
import type SettingVariantField from "@/components/Settings/SettingVariantField";
import type { ComponentProps } from "react";

import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

import type { AlertSettingsVariant } from "@/shared/models/AlertSettingsVariant";

interface Props {
    alert: AlertDefinition;

    settings: Record<string, string>;

    variant: AlertSettingsVariant;

    variants: AlertSettingsVariant[];

    selectedVariantId: string;

    onSettingChange(key: string, value: string): void;

    onVariantChange?(changes: Partial<AlertSettingsVariant>): void;

    onSelectedVariantChange(id: string): void;

    onCreateVariant(): void;

    onDuplicateVariant(): void;

    onRemoveVariant(): void;

    variantField?: ComponentProps<typeof SettingVariantField>;
}

const VARIANT_FIELDS = new Set(["title", "message", "image", "sound"]);

export default function AlertSettingsPanel({
    alert,
    settings,
    variant,
    variants,
    selectedVariantId,
    onSelectedVariantChange,
    onCreateVariant,
    onDuplicateVariant,
    onRemoveVariant,
    onSettingChange,
    onVariantChange,
    variantField
}: Readonly<Props>) {
    const mergedSettings = {
        ...settings,

        [`${alert.id}.title`]: variant.title,
        [`${alert.id}.message`]: variant.message,
        [`${alert.id}.image`]: variant.image ?? "",
        [`${alert.id}.sound`]: variant.sound ?? ""
    };

    return (
        <div className="alert-settings">
            <AlertSection
                section={alert.settings}
                variables={alert.variables ?? []}
                settings={mergedSettings}
                onChange={(key, value) => {
                    const field = key.split(".").pop()!;

                    if (VARIANT_FIELDS.has(field)) {
                        onVariantChange?.({
                            [field]: (field === "image" || field === "sound") && value === "" ? null : value
                        } as Partial<AlertSettingsVariant>);

                        return;
                    }

                    onSettingChange(key, value);
                }}
                variantField={
                    alert.variantsRule
                        ? {
                              rule: alert.variantsRule,

                              variants,
                              selectedVariantId,
                              threshold: variant.threshold,

                              onVariantChange: onSelectedVariantChange,

                              onThresholdChange: value =>
                                  onVariantChange?.({
                                      threshold: value
                                  }),

                              onCreate: onCreateVariant,
                              onDuplicate: onDuplicateVariant,
                              onRemove: onRemoveVariant
                          }
                        : undefined
                }
            />
        </div>
    );
}
