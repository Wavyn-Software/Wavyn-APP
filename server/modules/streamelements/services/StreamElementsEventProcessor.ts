// server/modules/streamelements/services/StreamElementsEventProcessor.ts

import type { StreamElementsActivity } from "@/shared/models/StreamElementsActivity";
import type { Platform } from "@/shared/platform/Platform";

import AlertDispatcher from "@/server/modules/alerts/services/AlertDispatcher";
import ExternalEventRepository from "@/server/modules/streamelements/repositories/ExternalEventRepository";
import StreamElementsActivityMapper from "@/server/modules/streamelements/services/StreamElementsActivityMapper";

class StreamElementsEventProcessor {
    process(platform: Platform, activity: StreamElementsActivity): boolean {
        const event = StreamElementsActivityMapper.map(platform, activity);

        if (!event) {
            return false;
        }

        const created = ExternalEventRepository.createIfNotExists("streamelements", platform, activity.type, activity._id);

        if (!created) {
            return false;
        }

        AlertDispatcher.dispatch(event);

        return true;
    }
}

export default new StreamElementsEventProcessor();
