// src/components/Alerts/Settings/AlertSection.tsx

import { Fragment, type ReactNode } from "react";

import SettingField from "@/components/Alerts/Settings/SettingField";

import type { AlertVariable } from "@/shared/alerts/AlertVariable";

import type { SettingsSection } from "@/shared/settings/SettingsSection";

import type { SettingVariantFieldProps } from "@/shared/settings/SettingVariantFieldProps";

interface Props {
    section: SettingsSection;

    variables: AlertVariable[];

    settings: Record<string, string | undefined>;

    onChange(key: string, value: string): void;

    variantField?: SettingVariantFieldProps;

    settingsPrefix?: string;

    /** Controles extra dentro de un campo, por su clave (p. ej. `sound`: el volumen). */
    fieldExtras?: Partial<Record<string, ReactNode>>;

    /** Avisos debajo de la tarjeta de un campo, por su clave (p. ej. `variants`: el canal no tiene puntos). */
    fieldNotices?: Partial<Record<string, ReactNode>>;
}

/** Los textos de la alerta: el servidor cambia en ellos las variables (alerts.rs, `render`). */
const TEXT_FIELDS = new Set(["title", "subtitle"]);

const ASSET_FIELD_TYPES = new Set(["image", "audio", "video"]);

/**
 * Valor por defecto con el que se compara el campo para mostrar "restablecer".
 */
function getDefaultValue(field: SettingsSection["fields"][number]): string | undefined {
    if (field.key === "enabled") return "true";
    if (field.key === "tts.enabled") return "false";
    if (field.type === "variants") return undefined;
    if (ASSET_FIELD_TYPES.has(field.type)) return "";

    return field.placeholder;
}

export default function AlertSection({
    section,
    variables,
    settings,
    onChange,
    variantField,
    settingsPrefix,
    fieldExtras,
    fieldNotices
}: Readonly<Props>) {
    const fields = [
        ...section.fields.filter(field => field.key === "enabled"),

        ...section.fields.filter(field => field.key === "variants"),

        ...section.fields.filter(field => field.key !== "enabled" && field.key !== "variants")
    ];

    return (
        <section className="alert-settings-section">
            <div className="alert-settings-section-fields">
                {fields.map(field => {
                    const settingKey = [settingsPrefix, section.id, field.key].filter(Boolean).join(".");
                    const defaultValue = getDefaultValue(field);

                    return (
                        <Fragment key={settingKey}>
                            <SettingField
                                label={field.label}
                                description={field.description}
                                placeholder={field.placeholder}
                                type={field.type}
                                disabled={field.disabled}
                                options={field.options}
                                value={settings[settingKey] ?? ""}
                                defaultValue={defaultValue}
                                variantField={field.type === "variants" && variantField ? variantField : undefined}
                                variables={TEXT_FIELDS.has(field.key) ? variables : undefined}
                                extra={fieldExtras?.[field.key]}
                                onChange={value => onChange(settingKey, value)}
                            />

                            {fieldNotices?.[field.key]}
                        </Fragment>
                    );
                })}
            </div>
        </section>
    );
}
