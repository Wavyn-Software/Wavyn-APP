// src/components/Alerts/AlertSettingsPanel.tsx

"use client";

import AlertSection from "@/components/Settings/AlertSection";

import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";

import type { AlertSettingsVariant } from "@/shared/models/AlertSettingsVariant";

import SettingField from "@/components/Settings/SettingField";

interface Props {
    alert: AlertDefinition;

    settings: Record<string, string>;

    variant: AlertSettingsVariant;

    onSettingChange(key: string, value: string): void;

    onVariantChange?(changes: Partial<AlertSettingsVariant>): void;
}

const VARIANT_FIELDS = new Set(["title", "message", "image", "sound"]);

export default function AlertSettingsPanel({ alert, settings, variant, onSettingChange, onVariantChange }: Readonly<Props>) {
    const mergedSettings = {
        ...settings,

        [`${alert.id}.title`]: variant.title,
        [`${alert.id}.message`]: variant.message,
        [`${alert.id}.image`]: variant.image ?? "",
        [`${alert.id}.sound`]: variant.sound ?? ""
    };

    return (
        <div className="alert-settings">
            <div className="alert-settings-section">
                <div className="alert-settings-section-header">
                    <h3>Variante</h3>
                </div>

                <div className="alert-settings-section-fields">
                    <SettingField
                        label="Activar a partir de"
                        description="Número mínimo de seguidores para utilizar esta variante."
                        type="number"
                        disabled={variant.id === "default"}
                        value={String(variant.threshold)}
                        onChange={value => {
                            const threshold = Number(value);

                            onVariantChange?.({
                                threshold
                            });
                        }}
                    />
                </div>
            </div>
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
            />
        </div>
    );
}
