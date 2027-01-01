// src/lib/timers.ts

import type { Timer, TimerKind } from "@/shared/models/TimersSettings";
import type { TimerRun } from "@/shared/models/TimersState";

import { formatEventDate } from "@/lib/eventFormatters";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Si se inicia y se pausa; los demás siguen el reloj. */
export const canRun = (kind: TimerKind) => kind === "stopwatch" || countsDown(kind);

/** Si cuenta hacia atrás desde una duración. */
export const countsDown = (kind: TimerKind) => kind === "countdown" || kind === "extensible";

const pad = (value: number, length = 2) => String(value).padStart(length, "0");

/** La fecha y la hora que se ven en un reloj de esa zona (sin zona, o si no existe, la de este PC). */
export function zonedDate(now: number, timeZone: string) {
    const date = new Date(now);

    if (timeZone) {
        try {
            const parts = new Intl.DateTimeFormat("en-US", {
                timeZone,
                hourCycle: "h23",
                year: "numeric",
                month: "numeric",
                day: "numeric",
                hour: "numeric",
                minute: "numeric",
                second: "numeric"
            }).formatToParts(date);
            const read = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find(part => part.type === type)?.value);

            return {
                year: read("year"),
                month: read("month"),
                day: read("day"),
                hours: read("hour"),
                minutes: read("minute"),
                seconds: read("second")
            };
        } catch {
            // Una zona a medio escribir
        }
    }

    return {
        year: date.getFullYear(),
        month: date.getMonth() + 1,
        day: date.getDate(),
        hours: date.getHours(),
        minutes: date.getMinutes(),
        seconds: date.getSeconds()
    };
}

/** El momento en el que en esa zona son ese día y esa hora. */
export function zonedTime(date: string, time: string, timeZone: string) {
    const wanted = Date.parse(`${date}T${time}Z`);

    if (Number.isNaN(wanted)) return null;

    const offset = (at: number) => {
        const { year, month, day, hours, minutes, seconds } = zonedDate(at, timeZone);

        return Date.UTC(year, month - 1, day, hours, minutes, seconds) - Math.floor(at / SECOND) * SECOND;
    };

    // Dos veces: la diferencia con UTC puede cambiar entre medias (el cambio de hora)
    return wanted - offset(wanted - offset(wanted));
}

/** Hasta cuándo cuenta un `until`: sin fecha, esa hora de hoy; sin hora, el principio de ese día. */
function target({ date, time, timeZone }: Timer, now: number) {
    if (!date && !time) return null;

    const today = zonedDate(now, timeZone);

    return zonedTime(date || `${today.year}-${pad(today.month)}-${pad(today.day)}`, time || "00:00", timeZone);
}

export interface TimerTime {
    /** Lo que muestra, en milisegundos. */
    ms: number;
    /** Lo que lleva en marcha (sin las pausas). */
    elapsed: number;
    finished: boolean;
}

/** El tiempo de un temporizador en un momento (en la hora del servidor). */
export function getTimerTime(timer: Timer, run: TimerRun | undefined, now: number): TimerTime {
    const added = run?.added ?? 0;

    if (timer.kind === "until") {
        const at = target(timer, now);
        const left = at === null ? 0 : at + added - now;

        return { ms: Math.max(0, left), elapsed: 0, finished: at !== null && left <= 0 };
    }

    const counted = (run?.elapsed ?? 0) + (run?.status === "running" ? Math.max(0, now - run.startedAt) : 0);

    if (timer.kind === "stopwatch") return { ms: Math.max(0, counted + added), elapsed: counted, finished: false };

    const total = Math.max(0, timer.seconds * SECOND + added);
    const elapsed = Math.min(counted, total);

    return { ms: total - elapsed, elapsed, finished: run !== undefined && run.status !== "idle" && elapsed >= total };
}

/** Los días, las horas, los minutos y los segundos de un tiempo. Hacia atrás se redondea hacia arriba: acaba en cero. */
export function splitTime(ms: number, down: boolean, decimals: Timer["decimals"] = 0) {
    const unit = SECOND / 10 ** decimals;
    const total = (down ? Math.ceil(ms / unit) : Math.floor(ms / unit)) * unit;

    return {
        days: Math.floor(total / DAY),
        hours: Math.floor((total % DAY) / HOUR),
        minutes: Math.floor((total % HOUR) / MINUTE),
        seconds: Math.floor((total % MINUTE) / SECOND),
        fraction: decimals ? pad(Math.round((total % SECOND) / unit), decimals) : ""
    };
}

export function formatDuration(ms: number, { format, decimals, kind }: Pick<Timer, "format" | "decimals" | "kind">) {
    const { days, hours, minutes, seconds, fraction } = splitTime(ms, kind !== "stopwatch", decimals);
    const end = fraction ? `.${fraction}` : "";
    const allHours = days * 24 + hours;

    if (format === "seconds") return `${(allHours * 60 + minutes) * 60 + seconds}${end}`;
    if (format === "minutes") return `${pad(allHours * 60 + minutes)}:${pad(seconds)}${end}`;
    if (format === "hours") return `${pad(allHours)}:${pad(minutes)}:${pad(seconds)}${end}`;
    if (days > 0) return `${days}d ${pad(hours)}:${pad(minutes)}:${pad(seconds)}${end}`;
    if (format === "days") return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}${end}`;

    return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}${end}` : `${pad(minutes)}:${pad(seconds)}${end}`;
}

/** El mayor tiempo que se puede escribir: 10 años, como en desktop/src/server/timers.rs. */
export const MAX_SECONDS = 10 * 365 * 86_400;

/** Las variables de la hora, de 24 horas o, con `{am}` en el formato, de 12; las de la fecha son las del evento (`formatEventDate`). */
export const CLOCK_VARIABLES = ["{hh}", "{h}", "{min}", "{seg}", "{am}"];

export function formatClock(now: number, format: string, timeZone: string) {
    const { year, month, day, hours, minutes, seconds } = zonedDate(now, timeZone);
    const clockHours = format.includes("{am}") ? hours % 12 || 12 : hours;
    const variables: Record<string, string> = {
        hh: pad(clockHours),
        h: String(clockHours),
        min: pad(minutes),
        seg: pad(seconds),
        am: hours < 12 ? "AM" : "PM"
    };

    return formatEventDate(
        `${year}-${pad(month)}-${pad(day)}`,
        // {HH} y {H}, de lo que se guardó antes, son {hh} y {h}
        format.replace(/\{(HH|H|hh|h|min|seg|am)\}/g, (_, key: string) => variables[key.toLowerCase()])
    );
}

/** El texto de un temporizador en ese momento. */
export function getTimerText(timer: Timer, run: TimerRun | undefined, now: number) {
    if (timer.kind === "clock") return formatClock(now, timer.clockFormat, timer.timeZone);

    const { ms, finished } = getTimerTime(timer, run, now);

    return finished && timer.finishedText ? timer.finishedText : formatDuration(ms, timer);
}

/** Cuánto falta para que pueda cambiar el texto: las milésimas, en cada fotograma; el resto, diez veces por segundo. */
export const getTick = ({ decimals, kind }: Timer) => (decimals === 3 && kind !== "clock" ? 16 : 100);

/** «+5:00»: el tiempo que se ha añadido (o quitado). */
export function formatAdded(ms: number) {
    const time = formatDuration(Math.abs(ms), { format: "auto", decimals: 0, kind: "stopwatch" });

    return `${ms < 0 ? "−" : "+"}${time}`;
}
