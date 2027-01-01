// src/lib/customTimerData.ts

import type { Timer } from "@/shared/models/TimersSettings";
import type { TimerRun } from "@/shared/models/TimersState";

import { countsDown, formatAdded, formatDuration, getTimerText, getTimerTime, splitTime, zonedDate } from "@/lib/timers";

/** El tiempo por partes: en los relojes, la hora. */
function getParts(timer: Timer, ms: number, now: number) {
    if (timer.kind !== "clock") return splitTime(ms, timer.kind !== "stopwatch");

    const { hours, minutes, seconds } = zonedDate(now, timer.timeZone);

    return { days: 0, hours, minutes, seconds };
}

/**
 * Los datos de un temporizador para el código personalizado. Los dos overlays de los extensibles (el tiempo que queda y
 * el que lleva) reciben los dos tiempos y lo añadido: un diseño puede mostrarlo todo junto.
 */
export function customTimerData(
    timer: Timer,
    run: TimerRun | undefined,
    now: number,
    added: TimerRun["last"],
    elapsedView: boolean
): Record<string, unknown> {
    const { ms, elapsed, finished } = getTimerTime(timer, run, now);
    const remainingText = getTimerText(timer, run, now);
    const elapsedText = formatDuration(elapsed, timer.elapsed.format);
    const remaining = getParts(timer, ms, now);
    const elapsedParts = splitTime(elapsed, false);
    const total = ms + elapsed;
    const addedTotal = run?.added ?? 0;

    return {
        id: timer.slug,
        name: timer.name,
        kind: timer.kind,
        status: run?.status ?? "idle",
        text: elapsedView ? elapsedText : remainingText,
        finished,
        ...(elapsedView ? elapsedParts : remaining),
        // Las variables: {{time_left}}, {{time_elapsed}}...
        time_left: timer.kind === "stopwatch" ? "" : remainingText,
        time_elapsed: elapsedText,
        time_added: added ? formatAdded(added.ms) : "",
        time_added_total: addedTotal ? formatAdded(addedTotal) : "",
        added_by: added?.user ?? "",
        added_event: added?.event ?? "",
        // El nombre de antes de {{time_elapsed}}
        elapsedText,
        elapsed: elapsedParts,
        remaining,
        // Con un decimal: si no, cambiaría diez veces por segundo
        percent: countsDown(timer.kind) && total > 0 ? Math.round((ms / total) * 1000) / 10 : null,
        added,
        addedTotal
    };
}
