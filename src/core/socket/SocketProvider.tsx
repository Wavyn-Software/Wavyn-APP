// src/core/socket/SocketProvider.tsx
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import EventBus from "../events/EventBus";

import { SocketContext } from "./SocketContext";

import { SocketContextType, SocketMessage } from "./types";

import { AppConfig } from "@/config/app";

export default function SocketProvider({ children }: Readonly<React.PropsWithChildren>) {
    const socket = useRef<WebSocket | null>(null);

    const [connected, setConnected] = useState(false);

    useEffect(() => {
        socket.current = new WebSocket(AppConfig.websocket);

        socket.current.onopen = () => {
            console.log("🟢 Socket conectado");

            setConnected(true);
        };

        socket.current.onclose = () => {
            console.log("🔴 Socket desconectado");

            setConnected(false);
        };

        socket.current.onmessage = message => {
            EventBus.publish(JSON.parse(message.data));
        };

        return () => {
            socket.current?.close();
        };
    }, []);

    const send = useCallback((data: SocketMessage) => {
        if (!socket.current) return;

        if (socket.current.readyState !== WebSocket.OPEN) return;

        socket.current.send(JSON.stringify(data));
    }, []);

    const value = useMemo<SocketContextType>(
        () => ({
            connected,

            send
        }),
        [connected, send]
    );

    return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}
