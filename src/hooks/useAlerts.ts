// src/hooks/useAlerts.ts

import { useCallback, useEffect, useState } from "react";

import { t } from "@wavyn/core/i18n";
import useEvent from "@/core/events/useEvent";
import { useToast } from "@wavyn/core/toast/ToastContext";

import { apiRequest } from "@wavyn/core/lib/api";

import { MessageType } from "@/shared/socket/MessageType";

import type { Alert } from "@/shared/models/Alert";

interface AlertHistoryResponse {
    items: Alert[];

    page: number;

    pageSize: number;

    total: number;

    totalPages: number;
}

interface AlertsResponse {
    playing: Alert | null;

    pending: Alert[];

    history: AlertHistoryResponse;
}

const initialState: AlertsResponse = {
    playing: null,

    pending: [],

    history: {
        items: [],

        page: 1,

        pageSize: 20,

        total: 0,

        totalPages: 1
    }
};

export default function useAlerts() {
    const toast = useToast();

    const [alerts, setAlerts] = useState<AlertsResponse>(initialState);

    const [page, setPage] = useState(1);

    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        try {
            const response = await fetch(`/api/alerts?page=${page}`);

            if (!response.ok) {
                return;
            }

            const data = (await response.json()) as AlertsResponse;

            setAlerts(data);

            if (data.history.page !== page) {
                setPage(data.history.page);
            }
        } finally {
            setLoading(false);
        }
    }, [page]);

    useEffect(() => {
        void load();
    }, [load]);

    useEvent(MessageType.AlertsUpdated, () => {
        void load();
    });

    /**
     * Cancela una alerta pendiente o vuelve a reproducirla.
     */
    const runAction = useCallback(
        async (alert: Alert, action: "cancel" | "replay") => {
            try {
                await apiRequest(`/api/alerts/${alert.id}/${action}`, { method: "POST" });

                await load();
            } catch (error) {
                toast.error({
                    title: action === "cancel" ? t("app.alerts.couldntCancelTheAlert") : t("app.alerts.couldntReplayTheAlert"),
                    message: error instanceof Error ? error.message : undefined
                });
            }
        },
        [load, toast]
    );

    return {
        alerts,

        /** Solo durante la primera carga. */
        loading,

        page,

        setPage,

        reload: load,

        runAction
    };
}
