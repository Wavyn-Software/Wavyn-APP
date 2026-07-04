import SettingsRepository from "@/server/repositories/SettingsRepository";

import TemplateEngine from "@/server/templates/TemplateEngine";

import { Alert } from "@/shared/models/Alert";
import { AlertView } from "@/shared/models/AlertView";

import { AlertResolver } from "./AlertResolver";

export default class FollowResolver implements AlertResolver {
    readonly type = "follow";

    build(alert: Alert): AlertView {
        const payload = alert.payload as Record<string, unknown>;

        const title = SettingsRepository.get("follow.title") ?? "";

        const message = SettingsRepository.get("follow.message") ?? "";

        return {
            id: alert.id,

            type: alert.type,

            title: TemplateEngine.render(title, payload),

            message: TemplateEngine.render(message, payload),

            duration: Number(SettingsRepository.get("follow.duration") ?? 5000),

            sound: SettingsRepository.get("follow.sound"),

            image: SettingsRepository.get("follow.image"),

            enabled: SettingsRepository.get("follow.enabled") === "true",

            priority: Number(SettingsRepository.get("follow.priority") ?? "0"),

            payload
        };
    }
}
