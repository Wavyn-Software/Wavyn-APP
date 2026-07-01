"use client";

import { useEffect } from "react";

import { useStreamStore } from "@/store/stream.store";

export default function useEventStream(callback: (event: any) => void) {
    const setConnected = useStreamStore(state => state.setConnected);

    useEffect(() => {
        const source = new EventSource("/api/events/stream");

        source.onopen = () => {
            setConnected(true);
        };

        source.onerror = () => {
            setConnected(false);
        };

        source.onmessage = message => {
            console.log("Evento SSE");

            console.log(message.data);

            callback(JSON.parse(message.data));
        };

        return () => {
            source.close();

            setConnected(false);
        };
    }, []);
}
