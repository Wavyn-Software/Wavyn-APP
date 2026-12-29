// src/hooks/useActivityFeed.ts

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import useSavedState from "@wavyn/core/hooks/useSavedState";
import useEvent from "@/core/events/useEvent";

import type StreamElementsEventType from "@/shared/alerts/StreamElementsEventType";
import type { Alert } from "@/shared/models/Alert";
import { Platform } from "@wavyn/core/shared/Platform";
import { MessageType } from "@/shared/socket/MessageType";

/**
 * Por defecto se muestra todo: los filtros guardan lo que se ha desactivado.
 */
export interface ActivityFeedFilters {
    hiddenPlatforms: Platform[];
    hiddenTypes: StreamElementsEventType[];
    search: string;
}

interface ActivityFeedResponse {
    items: Alert[];
    typeCounts: Record<string, number>;
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
}

type HiddenFilters = Omit<ActivityFeedFilters, "search">;

const NOTHING_HIDDEN: HiddenFilters = { hiddenPlatforms: [], hiddenTypes: [] };

function isHidden(value: unknown): value is HiddenFilters {
    const { hiddenPlatforms, hiddenTypes } = (value ?? {}) as Partial<HiddenFilters>;

    return Array.isArray(hiddenPlatforms) && Array.isArray(hiddenTypes);
}

const PAGE_SIZE = 25;
const SEARCH_DELAY = 250;

/**
 * Feed de actividad paginado y filtrado. Se recarga solo cuando cambian las alertas.
 *
 * @param filterTypes tipos que se pueden filtrar; al desactivar alguno se piden solo los demás.
 */
export default function useActivityFeed(filterTypes: readonly StreamElementsEventType[]) {
    // Lo oculto sigue oculto al volver a abrir la aplicación; la búsqueda, no
    const [hidden, setHidden] = useSavedState<HiddenFilters>("wavyn.activityFeed.hidden", NOTHING_HIDDEN, isHidden);
    const [search, setSearch] = useState("");
    const [appliedSearch, setAppliedSearch] = useState("");
    const filters = useMemo<ActivityFeedFilters>(() => ({ ...hidden, search: appliedSearch }), [hidden, appliedSearch]);
    const [page, setPage] = useState(1);

    const [data, setData] = useState<ActivityFeedResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    // Evita que una respuesta lenta sobrescriba otra más reciente.
    const requestId = useRef(0);

    // La búsqueda se aplica tras una pausa al escribir.
    useEffect(() => {
        const timeout = setTimeout(() => {
            setAppliedSearch(search);
            setPage(1);
        }, SEARCH_DELAY);

        return () => clearTimeout(timeout);
    }, [search]);

    const load = useCallback(async () => {
        const id = ++requestId.current;

        const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });

        // Solo se filtra si hay algo desactivado: se envían los valores que siguen activos.
        if (filters.hiddenPlatforms.length) {
            params.set(
                "platform",
                Object.values(Platform)
                    .filter(platform => !filters.hiddenPlatforms.includes(platform))
                    .join(",")
            );
        }

        if (filters.hiddenTypes.length) {
            params.set("type", filterTypes.filter(type => !filters.hiddenTypes.includes(type)).join(","));
        }

        if (filters.search.trim()) params.set("q", filters.search.trim());

        try {
            const response = await fetch(`/api/activity-feed?${params}`, { cache: "no-store" });

            if (!response.ok) throw new Error(`HTTP ${response.status}`);

            const result = (await response.json()) as ActivityFeedResponse;

            if (id !== requestId.current) return;

            setData(result);
            setError(false);

            if (result.page !== page) setPage(result.page);
        } catch (loadError) {
            if (id !== requestId.current) return;

            console.error("[ActivityFeed] Error cargando el feed:", loadError);
            setError(true);
        } finally {
            if (id === requestId.current) setLoading(false);
        }
    }, [filters, page, filterTypes]);

    useEffect(() => {
        // Carga del servidor: el estado cambia al llegar la respuesta.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void load();
    }, [load]);

    useEvent(MessageType.AlertsUpdated, () => {
        void load();
    });

    /** Cambia los filtros (salvo la búsqueda) y vuelve a la primera página. */
    const setFilters = useCallback(
        (update: (current: HiddenFilters) => HiddenFilters) => {
            setHidden(update);
            setPage(1);
        },
        [setHidden]
    );

    /** Vuelve a mostrarlo todo. */
    const clearFilters = useCallback(() => {
        setSearch("");
        setAppliedSearch("");
        setHidden(NOTHING_HIDDEN);
        setPage(1);
    }, [setHidden]);

    return {
        items: data?.items ?? [],
        typeCounts: data?.typeCounts ?? {},
        total: data?.total ?? 0,
        totalPages: data?.totalPages ?? 1,
        page,
        setPage,
        filters,
        setFilters,
        search,
        setSearch,
        clearFilters,
        /** Solo durante la primera carga. */
        loading,
        error,
        reload: load
    };
}
