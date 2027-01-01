// shared/models/TimersState.ts

import type { TimerKind } from "@/shared/models/TimersSettings";

export type TimerStatus = "idle" | "running" | "paused" | "finished";

/** Cómo va un temporizador (desktop/src/server/timers.rs), en milisegundos. El tiempo se calcula aquí a partir de ello. */
export interface TimerRun {
    id: string;
    name: string;
    kind: TimerKind;
    status: TimerStatus;
    /** Lo que ha contado hasta `startedAt`, o en total si no está en marcha. */
    elapsed: number;
    added: number;
    startedAt: number;
    /** Las secciones que lleva hechas un pomodoro, entre todos los ciclos; el tiempo es el de la que está en curso. */
    step: number;
    /** El último tiempo añadido; `event`, el tipo del evento o vacío si fue a mano. */
    last: { ms: number; at: number; event: string; user: string } | null;
}

/** La respuesta de /api/timers y el mensaje `timers.state`. */
export interface TimersState {
    /** La hora del servidor: el overlay puede estar en otro PC. */
    now: number;
    timers: TimerRun[];
}
