"use client";

import { useEffect, useState } from "react";
import useEvent from "@/core/events/useEvent";
import { MessageType } from "@/shared/socket/MessageType";
import { Alert } from "@/shared/models/Alert";

interface AlertsResponse {
    playing: Alert | null;

    pending: Alert[];

    history: Alert[];
}

export default function useAlerts() {
    const [alerts, setAlerts] = useState<AlertsResponse>({
        playing: null,

        pending: [],

        history: []
    });

    async function load() {
        const response = await fetch("/api/alerts");

        setAlerts(await response.json());
    }

    useEffect(() => {
        load();
    }, []);

    useEvent(MessageType.AlertsUpdated, () => {
        load();
    });

    return {
        alerts,

        reload: load
    };
}
