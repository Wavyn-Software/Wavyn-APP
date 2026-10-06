// src/core/events/useEvent.ts

"use client";

import { useEffect, useRef } from "react";

import EventRouter from "@/shared/core/events/EventRouter";

export default function useEvent<T = unknown>(type: string, callback: (data: T) => void) {
    const callbackRef = useRef(callback);

    console.log("useEvent", type, callback);

    useEffect(() => {
        callbackRef.current = callback;
    }, [callback]);

    useEffect(() => {
        return EventRouter.register<T>(type, data => {
            callbackRef.current(data);
        });
    }, [type]);
}
