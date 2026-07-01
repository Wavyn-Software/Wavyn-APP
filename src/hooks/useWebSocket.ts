"use client";

import { useEffect, useRef } from "react";

import { StreamEvent } from "@/types/events";

export default function useWebSocket<T>(callback: (event: StreamEvent<T>) => void) {
    const socket = useRef<WebSocket | null>(null);
    const callbackRef = useRef(callback);

    callbackRef.current = callback;

    useEffect(() => {
        socket.current = new WebSocket("ws://localhost:5181");

        socket.current.onopen = () => {
            console.log("🟢 WS conectado");
        };

        socket.current.onmessage = event => {
            callbackRef.current(JSON.parse(event.data) as StreamEvent<T>);
        };

        socket.current.onclose = () => {
            console.log("🔴 WS cerrado");
        };

        return () => {
            socket.current?.close();
            socket.current = null;
        };
    }, []);
}
