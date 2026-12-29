// shared/alerts/createAlertDefinition.ts

import { getLocale, type Locale, t } from "@wavyn/core/i18n";
import AssetType from "@/shared/models/AssetType";
import type { Platform } from "@wavyn/core/shared/Platform";
import DefaultData from "@/shared/settings/defaults.json";
import EnglishDefaultData from "@/shared/settings/defaults.en.json";

import type { AlertDefinition } from "./AlertDefinition";

export type AlertSpec = Pick<AlertDefinition, "id" | "title" | "icon" | "variables" | "variantsRule">;

const DEFAULTS: Record<Locale, Record<string, string>> = { es: DefaultData, en: { ...DefaultData, ...EnglishDefaultData } };

/**
 * Construye la definición completa de una alerta. Todas las alertas comparten
 * los mismos campos de configuración; solo cambian textos, variables y variantes.
 */
export default function createAlertDefinition(platform: Platform, spec: AlertSpec): AlertDefinition {
    const { id, title, icon, variables, variantsRule } = spec;

    const placeholder = (key: string) => DEFAULTS[getLocale()][`streamelements.${platform}.${id}.${key}`];

    return {
        ...spec,

        settings: {
            id,
            title,
            icon,
            fields: [
                {
                    key: "title",
                    label: t("streamInfoSection.title"),
                    description: t("app.createAlertDefinition.titleThatWillAppearInThe"),
                    placeholder: placeholder("title"),
                    type: "text"
                },
                {
                    key: "subtitle",
                    label: t("app.createAlertDefinition.subtitle"),
                    description: t("app.createAlertDefinition.availableVariables", {
                        channels: variables.map(variable => `{${variable.name}}`).join(" ")
                    }),
                    placeholder: placeholder("subtitle"),
                    type: "textarea"
                },
                {
                    key: "duration",
                    label: t("moderationModals.duration"),
                    placeholder: placeholder("duration"),
                    type: "number"
                },
                {
                    key: "priority",
                    label: t("app.createAlertDefinition.priority"),
                    placeholder: placeholder("priority"),
                    type: "number"
                },
                {
                    key: "sound",
                    label: t("app.createAlertDefinition.sound"),
                    type: AssetType.Audio
                },
                {
                    key: "image",
                    label: t("app.createAlertDefinition.image"),
                    type: AssetType.Image
                },
                {
                    key: "enabled",
                    label: t("kickRewardsSection.enabled"),
                    type: "boolean"
                },
                ...(variantsRule
                    ? [
                          {
                              key: "variants",
                              label: t("app.createAlertDefinition.variants"),
                              type: "variants" as const
                          }
                      ]
                    : [])
            ]
        }
    };
}
