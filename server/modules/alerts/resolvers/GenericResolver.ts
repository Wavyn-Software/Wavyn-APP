// server/alerts/resolvers/GenericResolver.ts

import SettingsRepository from "@/server/repositories/SettingsRepository";

import TemplateEngine from "@/server/templates/TemplateEngine";

import type { AlertDefinition } from "@/shared/alerts/AlertDefinition";
import type { Alert } from "@/shared/models/Alert";
import type { AlertView } from "@/shared/models/AlertView";
import { parseAlertVisualSettings } from "@/shared/models/AlertVisualSettings";
import { parseCustomOverlaySettings } from "@/shared/models/CustomOverlaySettings";

import type { AlertResolver } from "./AlertResolver";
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

        const settings = resolveAlertSettings(alert.platform, this.definition, payload, SettingsRepository);

        const title = settings.title ?? "";

        const subtitle = settings.subtitle ?? "";

        const visual = parseAlertVisualSettings(settings.visual ?? null);

        let parsedCustom = null;
        try {
            parsedCustom = settings.custom ? JSON.parse(settings.custom) : null;
        } catch {
            parsedCustom = null;
        }
        const custom = parseCustomOverlaySettings(parsedCustom);

        return {
            id: alert.id,

            type: alert.type,

            platform: alert.platform,

            title: TemplateEngine.render(title, context),

            subtitle: TemplateEngine.render(subtitle, context),

            duration: Number(settings.duration ?? 5000),

            sound: settings.sound || null,

            image: settings.image || null,

            tts: settings.tts,

            visual,

            custom,

            enabled: settings.enabled === "true",

            priority: Number(settings.priority ?? "0"),

            payload
        };
    }
}
