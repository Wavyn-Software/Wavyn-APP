// server/services/StreamElementsEventProcessor.ts

import ExternalEventRepository from "@/server/repositories/ExternalEventRepository";

import type { StreamElementsActivity } from "@/shared/models/StreamElementsActivity";

import AlertDispatcher from "./AlertDispatcher";
import StreamElementsActivityMapper from "./StreamElementsActivityMapper";

class StreamElementsEventProcessor {
    process(activity: StreamElementsActivity): boolean {
        const event = StreamElementsActivityMapper.map(activity);

        if (!event) {
            return false;
        }

        if (!ExternalEventRepository.createIfNotExists("streamelements", activity.type, activity._id)) {
            return false;
        }

        AlertDispatcher.dispatch(event);

        return true;
    }
}

export default new StreamElementsEventProcessor();
