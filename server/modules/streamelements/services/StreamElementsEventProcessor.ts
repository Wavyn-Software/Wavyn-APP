// server/modules/streamelements/services/StreamElementsEventProcessor.ts

import type { StreamElementsActivity } from "@/shared/models/StreamElementsActivity";
import type { Platform } from "@/shared/platform/Platform";

import CrashLogService from "@/server/services/CrashLogService";

import AlertService from "@/server/modules/alerts/services/AlertService";
import ExternalEventRepository from "@/server/modules/streamelements/repositories/ExternalEventRepository";
import StreamElementsActivityMapper from "@/server/modules/streamelements/services/StreamElementsActivityMapper";

class StreamElementsEventProcessor {
    process(platform: Platform, activity: StreamElementsActivity): boolean {
        const event = StreamElementsActivityMapper.map(platform, activity);

        // // TESTS
        // console.log(`[StreamElementsEventProcessor] Procesando evento de StreamElements: ${JSON.stringify(activity, null, 4)}`);
        // console.log(`[StreamElementsEventProcessor] Evento mapeado: ${JSON.stringify(event, null, 4)}`);

        if (!event) {
            CrashLogService.create(
                "streamelements",
                platform,
                activity.type,
                `No existe un mapper de alerta para el evento "${activity.type}".`,
                activity
            );

            return false;
        }

        const created = ExternalEventRepository.createIfNotExists("streamelements", platform, activity.type, activity._id);

        if (!created) {
            return false;
        }

        AlertService.create(event.platform, event.type, event.provider, event.payload);

        return true;
    }
}

export default new StreamElementsEventProcessor();
