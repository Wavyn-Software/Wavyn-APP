import SettingsRepository from "@/server/repositories/SettingsRepository";

import TemplateEngine from "@/server/templates/TemplateEngine";

import { Alert } from "@/shared/models/Alert";

import { AlertView } from "@/shared/models/AlertView";

export default class TemplateService {
    static build(alert: Alert): AlertView {
        const payload = alert.payload as Record<string, unknown>;

        const prefix = alert.type;

        const title = SettingsRepository.get(`${prefix}.title`) ?? "";

        const message = SettingsRepository.get(`${prefix}.message`) ?? "";

        const duration = Number(SettingsRepository.get(`${prefix}.duration`) ?? 5000);

        const sound = SettingsRepository.get(`${prefix}.sound`);

        const image = SettingsRepository.get(`${prefix}.image`);

        const enabled = SettingsRepository.get(`${prefix}.enabled`) === "true";

        const priority = Number(SettingsRepository.get(`${prefix}.priority`) ?? "0");

        return {
            id: alert.id,

            type: alert.type,

            title: TemplateEngine.render(
                title,

                payload
            ),

            message: TemplateEngine.render(
                message,

                payload
            ),

            duration,

            sound,

            image,

            enabled,

            priority,

            payload
        };
    }
}
