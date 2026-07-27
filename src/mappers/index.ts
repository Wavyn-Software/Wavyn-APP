import type { AlertData } from "@/types/alerts";
import { EventType, type StreamEvent } from "@/types/events";

import followMapper from "./follow.mapper";

export type EventMapper = (event: StreamEvent) => AlertData;

export const mappers: Partial<Record<EventType, EventMapper>> = {
    [EventType.Follow]: followMapper
};

export default mappers;
