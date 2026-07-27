// src/core/socket/SocketProvider.tsx
"use client";

import { type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import EventBus from "../events/EventBus";

import { SocketContext } from "./SocketContext";

import type { SocketContextType } from "./types";

import { AppConfig } from "@/config/app";

import type { SocketMessage } from "@/shared/socket/SocketMessage";

import { AlertContext } from "@/core/alerts/AlertContext";

import { MessageType } from "@/shared/socket/MessageType";

export default function SocketProvider({ children }: Readonly<PropsWithChildren>) {
    const socket = useRef<WebSocket | null>(null);

    const { setCurrent } = useContext(AlertContext);

    const [connected, setConnected] = useState(false);

    useEffect(() => {
        socket.current = new WebSocket(AppConfig.websocket);

        socket.current.onopen = () => {
            setConnected(true);
        };

        socket.current.onclose = () => {
            setConnected(false);
        };

        socket.current.onmessage = message => {
            const event = JSON.parse(message.data);

            EventBus.publish(event);

            switch (event.type) {
                case MessageType.AlertShow:
                    setCurrent(event.data);
                    break;

                case MessageType.AlertEnd:
                    setCurrent(null);
                    break;
            }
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
