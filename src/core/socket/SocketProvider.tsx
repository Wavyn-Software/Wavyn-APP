// src/core/socket/SocketProvider.tsx

"use client";

import { type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import EventBus from "@/core/events/EventBus";

import { SocketContext } from "./SocketContext";

import type { SocketContextType } from "./types";

import { AppConfig } from "@/config/app";

import type { SocketMessage } from "@/shared/socket/SocketMessage";

import { AlertContext } from "@/core/alerts/AlertContext";

import type { AlertView } from "@/shared/models/AlertView";
import { MessageType } from "@/shared/socket/MessageType";

export default function SocketProvider({ children }: Readonly<PropsWithChildren>) {
    const socket = useRef<WebSocket | null>(null);

    const { setCurrent } = useContext(AlertContext);

    const [connected, setConnected] = useState(false);

    useEffect(() => {
        const websocket = new WebSocket(AppConfig.websocket);

        socket.current = websocket;

        websocket.onopen = () => {
            setConnected(true);
        };

        websocket.onclose = () => {
            setConnected(false);
        };

        websocket.onerror = error => {
            console.error("[SocketProvider] WebSocket error:", error);
        };

        websocket.onmessage = message => {
            try {
                const event = JSON.parse(message.data) as SocketMessage;

                EventBus.publish(event);

                switch (event.type) {
                    case MessageType.AlertShow:
                        setCurrent(event.data as AlertView);
                        break;

                    case MessageType.AlertEnd:
                        setCurrent(null);
                        break;
                }
            } catch (error) {
                console.error("[SocketProvider] Error procesando mensaje:", error);
            }
        };

        return () => {
            websocket.close();

            if (socket.current === websocket) {
                socket.current = null;
            }
        };
    }, [setCurrent]);

    const send = useCallback((data: SocketMessage) => {
        const websocket = socket.current;

        if (websocket?.readyState !== WebSocket.OPEN) {
            return;
        }

        websocket.send(JSON.stringify(data));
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
