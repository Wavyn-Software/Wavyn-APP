// server/modules/streamelements/services/StreamElementsEventProcessor.ts

import type { StreamElementsActivity } from "@/shared/models/StreamElementsActivity";
import type { Platform } from "@/shared/platform/Platform";

import CrashLogService from "@/server/services/CrashLogService";

import AlertService from "@/server/modules/alerts/services/AlertService";
import ExternalEventRepository from "@/server/modules/streamelements/repositories/ExternalEventRepository";
import StreamElementsActivityMapper from "@/server/modules/streamelements/services/StreamElementsActivityMapper";

/**
 * Una actividad recuperada más antigua que esto ya no se muestra en el overlay: solo queda en el feed y el historial
 * con su fecha real (al arrancar se recuperan meses de actividad).
 */
const RECOVERED_ALERT_WINDOW = 5 * 60 * 1000;

interface ProcessOptions {
    /** Viene de la recuperación (API de actividades), no del realtime. */
    recovered?: boolean;
}

class StreamElementsEventProcessor {
    process(platform: Platform, activity: StreamElementsActivity, options: ProcessOptions = {}): boolean {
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

        // Hora del evento (cuando siguieron, se suscribieron...), no la de cuando llega a la aplicación.
        const parsed = Date.parse(activity.createdAt);
        const createdAt = Number.isFinite(parsed) ? Math.min(parsed, Date.now()) : Date.now();

        if (options.recovered && Date.now() - createdAt > RECOVERED_ALERT_WINDOW) {
            AlertService.createPast(event.platform, event.type, event.provider, event.payload, createdAt);
        } else {
            AlertService.create(event.platform, event.type, event.provider, event.payload, undefined, createdAt);
        }

        return true;
    }
}

export default new StreamElementsEventProcessor();
