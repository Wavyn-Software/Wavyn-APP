// src/core/socket/SocketProvider.tsx

"use client";

import { type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { AppConfig } from "@/config/app";
import { AlertContext } from "@/core/alerts/AlertContext";
import EventBus from "@/shared/core/events/EventBus";

import type { AlertView } from "@/shared/models/AlertView";
import { MessageType } from "@/shared/socket/MessageType";
import type { SocketContextType } from "@/shared/socket/SocketContextType";
import type { SocketMessage } from "@/shared/socket/SocketMessage";
import { fetchRunningVersion, isUpdateReloadHandledByPage } from "@/utils/updateReload";

import { SocketContext } from "./SocketContext";

const RECONNECT_DELAY = 1000;

/**
 * Al volver a conectar tras perder la conexión (la app se ha cerrado): si ahora responde otra versión, se ha actualizado
 * mientras esta página estaba abierta, y se recarga para no quedarse con la versión anterior. La página /update que
 * instaló la actualización se recarga ella sola (isUpdateReloadHandledByPage).
 */
async function reloadIfUpdated(): Promise<void> {
    const version = await fetchRunningVersion();

    if (version && version !== process.env.NEXT_PUBLIC_APP_VERSION && !isUpdateReloadHandledByPage()) {
        globalThis.location.reload();
    }
}

export default function SocketProvider({ children }: Readonly<PropsWithChildren>) {
    const socket = useRef<WebSocket | null>(null);
    const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const mounted = useRef(false);
    const wasDisconnected = useRef(false);

    const { setCurrent } = useContext(AlertContext);

    const [connected, setConnected] = useState(false);

    const connect = useCallback(() => {
        if (!mounted.current) {
            return;
        }

        const current = socket.current;

        if (current && (current.readyState === WebSocket.CONNECTING || current.readyState === WebSocket.OPEN)) {
            return;
        }

        const websocket = new WebSocket(AppConfig.websocket);

        socket.current = websocket;

        websocket.onopen = () => {
            if (!mounted.current) {
                websocket.close();
                return;
            }

            setConnected(true);

            if (wasDisconnected.current) {
                wasDisconnected.current = false;
                void reloadIfUpdated();
            }
        };

        websocket.onclose = () => {
            if (socket.current === websocket) {
                socket.current = null;
            }

            setConnected(false);

            if (!mounted.current) {
                return;
            }

            wasDisconnected.current = true;

            reconnectTimer.current = setTimeout(() => {
                reconnectTimer.current = null;

                connect();
            }, RECONNECT_DELAY);
        };

        websocket.onerror = () => {
            // onclose se encargará de la reconexión.
        };

        websocket.onmessage = message => {
            try {
                const event = JSON.parse(message.data) as SocketMessage;

                console.log("[SocketProvider] Evento recibido:", event.type, event);

                EventBus.publish(event);

                switch (event.type) {
                    case MessageType.AlertShow:
                        setCurrent(event.data as AlertView);
                        break;

                    case MessageType.AlertEnd: {
                        const { id } = event.data as { id: string };

                        setCurrent(current => {
                            if (current?.id !== id) {
                                return current;
                            }

                            return null;
                        });

                        break;
                    }
                }
            } catch (error) {
                console.error("[SocketProvider] Error procesando mensaje:", error);
            }
        };
    }, [setCurrent]);

    useEffect(() => {
        mounted.current = true;

        connect();

        return () => {
            mounted.current = false;

            if (reconnectTimer.current) {
                clearTimeout(reconnectTimer.current);
                reconnectTimer.current = null;
            }

            const websocket = socket.current;

            socket.current = null;

            if (websocket) {
                websocket.close();
            }

            setConnected(false);
        };
    }, [connect]);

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
