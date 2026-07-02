// src/core/socket/SocketProvider.tsx
"use client";

import { PropsWithChildren, useCallback, useEffect, useMemo, useRef, useState, useContext } from "react";

import EventBus from "../events/EventBus";

import { SocketContext } from "./SocketContext";

import { SocketContextType } from "./types";

import { AppConfig } from "@/config/app";

import { SocketMessage } from "@/shared/socket/SocketMessage";

import { AlertContext } from "@/core/alerts/AlertContext";

import { MessageType } from "@/shared/socket/MessageType";

export default function SocketProvider({ children }: Readonly<PropsWithChildren>) {
    const socket = useRef<WebSocket | null>(null);

    const { setCurrent } = useContext(AlertContext);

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
            const event = JSON.parse(message.data);

            EventBus.publish(event);

            console.log("WS", event.type);
            console.log("setCurrent =", setCurrent);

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
