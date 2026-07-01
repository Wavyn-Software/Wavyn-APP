// src/core/events/useEvent.ts
"use client";

import { useEffect } from "react";

import EventRouter from "./EventRouter";

export default function useEvent(
    type: string,

    callback: (event: any) => void
) {
    useEffect(() => {
        return EventRouter.register(
            type,

            callback
        );
    }, [type]);
}
