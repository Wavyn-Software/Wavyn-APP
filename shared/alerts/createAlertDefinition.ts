// shared/alerts/createAlertDefinition.ts

import AssetType from "@/shared/models/AssetType";
import type { Platform } from "@wavyn/core/shared/Platform";
import DefaultData from "@/shared/settings/defaults.json";

import type { AlertDefinition } from "./AlertDefinition";

export type AlertSpec = Pick<AlertDefinition, "id" | "title" | "icon" | "variables" | "variantsRule">;

const DEFAULTS: Record<string, string> = DefaultData;

/**
 * Construye la definición completa de una alerta. Todas las alertas comparten
 * los mismos campos de configuración; solo cambian textos, variables y variantes.
 */
export default function createAlertDefinition(platform: Platform, spec: AlertSpec): AlertDefinition {
    const { id, title, icon, variables, variantsRule } = spec;

    const placeholder = (key: string) => DEFAULTS[`streamelements.${platform}.${id}.${key}`];

    return {
        ...spec,

        settings: {
            id,
            title,
            icon,
            fields: [
                {
                    key: "title",
                    label: "Título",
                    description: "Título que aparecerá en la alerta.",
                    placeholder: placeholder("title"),
                    type: "text"
                },
                {
                    key: "subtitle",
                    label: "Subtítulo",
                    description: `Variables disponibles: ${variables.map(variable => `{${variable.name}}`).join(" ")}`,
                    placeholder: placeholder("subtitle"),
                    type: "textarea"
                },
                {
                    key: "duration",
                    label: "Duración",
                    placeholder: placeholder("duration"),
                    type: "number"
                },
                {
                    key: "priority",
                    label: "Prioridad",
                    placeholder: placeholder("priority"),
                    type: "number"
                },
                {
                    key: "sound",
                    label: "Sonido",
                    type: AssetType.Audio
                },
                {
                    key: "image",
                    label: "Imagen",
                    type: AssetType.Image
                },
                {
                    key: "enabled",
                    label: "Activada",
                    type: "boolean"
                },
                ...(variantsRule
                    ? [
                          {
                              key: "variants",
                              label: "Variantes",
                              type: "variants" as const
                          }
                      ]
                    : [])
            ]
        }
    };
}
