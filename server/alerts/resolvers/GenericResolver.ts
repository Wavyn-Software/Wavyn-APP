import SettingsRepository from "@/server/repositories/SettingsRepository";

import TemplateEngine from "@/server/templates/TemplateEngine";

import { AlertDefinition } from "@/shared/alerts/AlertDefinition";
import { parseAlertVisualSettings } from "@/shared/alerts/alertVisualSettings";
import { Alert } from "@/shared/models/Alert";
import { AlertView } from "@/shared/models/AlertView";

import { AlertResolver } from "./AlertResolver";
import { resolveAlertSettings } from "./resolveAlertSettings";

type PayloadContextBuilder = (payload: Record<string, unknown>) => Record<string, unknown>;

export default class GenericResolver implements AlertResolver {
    constructor(
        readonly type: string,
        private readonly definition: AlertDefinition,
        private readonly buildContext: PayloadContextBuilder = () => ({})
    ) {}

    build(alert: Alert): AlertView {
        const payload = (alert.payload ?? {}) as Record<string, unknown>;
        const context = {
            ...payload,
            ...this.buildContext(payload)
        };

        const settings = resolveAlertSettings(this.definition, SettingsRepository);
        const title = settings.title ?? "";
        const message = settings.message ?? "";
        const visualSettings = parseAlertVisualSettings(settings.visual ?? null);

        return {
            id: alert.id,

            type: alert.type,

            title: TemplateEngine.render(title, context),

            message: TemplateEngine.render(message, context),

            duration: Number(settings.duration ?? 5000),

            sound: settings.sound ?? null,

            image: settings.image ?? null,

            visual: {
                positionX: visualSettings.positionX,
                positionY: visualSettings.positionY,
                scale: visualSettings.scale,
                fontSize: visualSettings.fontSize,
                textColor: visualSettings.textColor,
                backgroundColor: visualSettings.backgroundColor,
                alignment: visualSettings.alignment,
                fontFamily: visualSettings.fontFamily
            },

            enabled: settings.enabled === "true",

            priority: Number(settings.priority ?? "0"),

            payload
        };
    }
}
