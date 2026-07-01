// src/services/events.ts
import AlertService from "./alerts";

import mappers from "@/mappers";

import { StreamEvent } from "@/types/events";

class EventService {
    dispatch(event: StreamEvent) {
        const mapper = mappers[event.type];

        if (!mapper) return;

        AlertService.push(mapper(event));

        console.log("Dispatch");

        console.log(event);
    }
}

export default new EventService();
