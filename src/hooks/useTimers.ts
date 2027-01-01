// src/hooks/useTimers.ts

import { useCallback, useEffect, useState } from "react";

import { apiRequest } from "@wavyn/core/lib/api";

import useEvent from "@/core/events/useEvent";
import useSocket from "@/core/socket/useSocket";

import type { TimerRun, TimersState } from "@/shared/models/TimersState";
import { MessageType } from "@/shared/socket/MessageType";

interface Timers {
    runs: Map<string, TimerRun>;
    /** Lo que hay que sumar a la hora de este PC para tener la del servidor. */
    offset: number;
    /** Cuándo se leyeron por primera vez (hora del servidor): lo añadido antes no es nuevo. */
    since: number;
}

/** Cómo van los temporizadores, siempre al día. `null` mientras se leen. */
export default function useTimers() {
    const { connected } = useSocket();
    const [timers, setTimers] = useState<Timers | null>(null);

    const update = useCallback((state: TimersState) => {
        setTimers(current => ({
            runs: new Map(state.timers.map(run => [run.id, run])),
            offset: state.now - Date.now(),
            since: current?.since ?? state.now
        }));
    }, []);

    // También al volver a conectar: mientras tanto han podido cambiar
    useEffect(() => {
        if (!connected) return;

        let cancelled = false;

        apiRequest<TimersState>("/api/timers")
            .then(state => {
                if (!cancelled) update(state);
            })
            .catch(error => console.error("[Timers] Error leyendo los temporizadores:", error));

        return () => {
            cancelled = true;
        };
    }, [connected, update]);

    useEvent<TimersState>(MessageType.TimersState, update);

    return timers;
}

/** La hora del servidor, que avanza cada `interval` milisegundos. */
export function useNow(offset: number, interval: number) {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), interval);

        return () => window.clearInterval(timer);
    }, [interval]);

    return now + offset;
}
