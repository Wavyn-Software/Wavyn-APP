// src/routes/(overlay)/alerts/page.tsx

import { useEffect } from "react";
import { AnimatePresence } from "framer-motion";

import Alert from "@/components/Alerts/Alert";

import useCurrentAlert from "@/core/alerts/useCurrentAlert";
import useSocket from "@/core/socket/useSocket";
import { MessageType } from "@/shared/socket/MessageType";

export default function Alerts() {
    const { current } = useCurrentAlert();
    const { connected, send } = useSocket();

    useEffect(() => {
        if (!connected) {
            return;
        }

        send({ type: MessageType.AlertOverlayConnect, data: {} });

        return () => {
            send({ type: MessageType.AlertOverlayDisconnect, data: {} });
        };
    }, [connected, send]);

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
