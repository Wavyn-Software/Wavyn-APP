import SettingsRepository from "@/server/repositories/SettingsRepository";

import TemplateEngine from "@/server/templates/TemplateEngine";

import FollowDefinition from "@/shared/alerts/Follow";
import { Alert } from "@/shared/models/Alert";
import { AlertView } from "@/shared/models/AlertView";

import { AlertResolver } from "./AlertResolver";
import { resolveAlertSettings } from "./resolveAlertSettings";
import { parseAlertVisualSettings } from "@/shared/alerts/alertVisualSettings";

export default class FollowResolver implements AlertResolver {
    readonly type = "follow";

    build(alert: Alert): AlertView {
        const payload = alert.payload as Record<string, unknown>;
        const settings = resolveAlertSettings(FollowDefinition, SettingsRepository);

        const title = settings.title ?? "";
        const message = settings.message ?? "";
        const visualSettings = parseAlertVisualSettings(settings.visual ?? null);

        return {
            id: alert.id,

            type: alert.type,

            title: TemplateEngine.render(title, payload),

            message: TemplateEngine.render(message, payload),

            duration: Number(settings.duration ?? 5000),

            sound: settings.sound ?? null,

            image: settings.image ?? null,

            visual: {
                positionX: visualSettings.positionX,
                positionY: visualSettings.positionY,
                scale: visualSettings.scale,
                fontSize: visualSettings.fontSize
            },

            enabled: settings.enabled === "true",

            priority: Number(settings.priority ?? "0"),

            payload
        };
    }
}
