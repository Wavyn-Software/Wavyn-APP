// src/app/(overlay)/alerts/page.tsx

"use client";

import { useEffect } from "react";
import { AnimatePresence } from "framer-motion";

import Alert from "@/components/Alerts/Alert";

import useCurrentAlert from "@/core/alerts/useCurrentAlert";
import useSocket from "@/core/socket/useSocket";
import { MessageType } from "@/shared/socket/MessageType";

export default function Alerts() {
    const { current } = useCurrentAlert();
    const socket = useSocket();

    useEffect(() => {
        if (!socket.connected) {
            return;
        }

        socket.send({ type: MessageType.AlertOverlayConnect, data: {} });

        return () => {
            socket.send({ type: MessageType.AlertOverlayDisconnect, data: {} });
        };
    }, [socket.connected, socket.send]);

    return (
        <main className="overlay-root">
            <AnimatePresence mode="wait">
                {current ? (
                    <Alert
                        key={current.id}
                        alert={current}
                    />
                ) : null}
            </AnimatePresence>
        </main>
    );
}
