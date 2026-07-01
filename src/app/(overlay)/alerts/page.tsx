"use client";

import useWebSocket from "@/hooks/useWebSocket";

export default function Alerts() {
    useWebSocket(event => {
        console.log(event);
    });

    return <>Alerts</>;
}
