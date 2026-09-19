// src/components/AppReloadListener/AppReloadListener.tsx

"use client";

import { useEffect } from "react";

const CHANNEL_NAME = "obs-stream-app";

export default function AppReloadListener() {
    useEffect(() => {
        const channel = new BroadcastChannel(CHANNEL_NAME);

        const handleMessage = (event: MessageEvent) => {
            if (event.data?.type !== "reload") return;

            window.location.reload();
        };

        channel.addEventListener("message", handleMessage);

        return () => {
            channel.removeEventListener("message", handleMessage);
            channel.close();
        };
    }, []);

    return null;
}
