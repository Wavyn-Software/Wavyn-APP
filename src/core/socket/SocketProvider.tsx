// src/core/socket/SocketProvider.tsx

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

/** Una recarga por actualización como mucho cada 30 s: si algo falla, nunca entra en un bucle de recargas. */
const RELOAD_GUARD_MS = 30_000;
const RELOAD_GUARD_KEY = "wavyn-version-reload-at";

function reloadedRecently(): boolean {
    try {
        return Date.now() - Number(sessionStorage.getItem(RELOAD_GUARD_KEY) ?? 0) < RELOAD_GUARD_MS;
    } catch {
        return false;
    }
}

function markReload() {
    try {
        sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
    } catch {
        // Sin almacenamiento: solo se pierde la protección contra bucles.
    }
}

export default function SocketProvider({ children }: Readonly<PropsWithChildren>) {
    const socket = useRef<WebSocket | null>(null);
    const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const mounted = useRef(false);
    /**
     * Versión que respondía la app la primera vez que conectó esta página. No se usa la versión compilada en la página:
     * en desarrollo, si cambia package.json sin recompilar la página, no coincidiría nunca y la página se recargaría en
     * bucle.
     */
    const knownVersion = useRef<string | null>(null);

    const { setCurrent } = useContext(AlertContext);

    const [connected, setConnected] = useState(false);

    useEffect(() => {
        function connect() {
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

                // Al conectar (y al volver a conectar tras cerrarse la app): si ahora responde otra versión, la app se ha
                // actualizado mientras esta página estaba abierta y se recarga. La página /update que instaló la
                // actualización se recarga ella sola (isUpdateReloadHandledByPage).
                void fetchRunningVersion().then(version => {
                    if (!version || !mounted.current) return;

                    if (knownVersion.current === null) {
                        knownVersion.current = version;
                        return;
                    }

                    if (version !== knownVersion.current && !isUpdateReloadHandledByPage() && !reloadedRecently()) {
                        markReload();
                        globalThis.location.reload();
                    }
                });
            };

            websocket.onclose = () => {
                if (socket.current === websocket) {
                    socket.current = null;
                }

                setConnected(false);

                if (!mounted.current) {
                    return;
                }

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
        }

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
