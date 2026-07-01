"use client";

import { useEffect } from "react";

import eventBus from "@/lib/eventBus";

import { EventType, StreamEvent } from "@/types/events";

export default function useEvent<T>(type: EventType, callback: (event: StreamEvent<T>) => void) {
    useEffect(() => {
        return eventBus.subscribe<T>(type, callback);
    }, [type, callback]);
}
