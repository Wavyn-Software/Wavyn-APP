// src/lib/timers.ts

import type { Timer, TimerKind, TimerSection, TimerSound } from "@/shared/models/TimersSettings";
import type { TimerRun, TimerStatus } from "@/shared/models/TimersState";

import { formatEventDate } from "@/lib/eventFormatters";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Si se inicia y se pausa; los demás siguen el reloj. */
export const canRun = (kind: TimerKind) => kind === "stopwatch" || countsDown(kind);

/** Si cuenta hacia atrás desde una duración. */
export const countsDown = (kind: TimerKind) => kind === "countdown" || kind === "extensible" || kind === "pomodoro";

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

/** Lo que ha contado una cuenta atrás o un cronómetro. */
const getCounted = (run: TimerRun | undefined, now: number) =>
    (run?.elapsed ?? 0) + (run?.status === "running" ? Math.max(0, now - run.startedAt) : 0);

export interface SectionState {
    section: TimerSection | undefined;
    next: TimerSection | undefined;
    /** Las secciones que lleva hechas, entre todos los ciclos. */
    step: number;
    /** Desde 0. */
    index: number;
    /** Desde 1. */
    cycle: number;
    /** 0, sin fin. */
    cycles: number;
    /** Lo que lleva de la sección, y lo que dura en total. */
    elapsed: number;
    total: number;
}

/** Dónde está un pomodoro: pasa solo de una sección a otra, como en el servidor (settle_sections en timers.rs). */
export function getSection(timer: Timer, run: TimerRun | undefined, now: number): SectionState {
    const { sections } = timer;
    const count = sections.length;
    const cycles = timer.loop ? Math.max(0, Math.floor(timer.cycles)) : 1;
    const lengthOf = (step: number) => Math.max(1, sections[step % count]?.seconds ?? 0) * SECOND;
    const isLast = (at: number) => count === 0 || (cycles > 0 && at + 1 >= count * cycles);

    let step = run?.step ?? 0;
    let elapsed = getCounted(run, now);
    let total = count === 0 ? 0 : Math.max(0, lengthOf(step) + (run?.added ?? 0));

    while (elapsed >= total && !isLast(step)) {
        elapsed = run?.status === "running" ? elapsed - total : 0;
        step++;

        // Los ciclos enteros, de una vez
        const cycle = sections.reduce((sum, _, index) => sum + lengthOf(index), 0);
        const left = cycles > 0 ? Math.floor((count * cycles - step - 1) / count) : Number.POSITIVE_INFINITY;
        const whole = Math.min(Math.floor(elapsed / cycle), left);

        step += whole * count;
        elapsed -= whole * cycle;
        total = lengthOf(step);
    }

    return {
        section: sections[step % count],
        next: isLast(step) ? undefined : sections[(step + 1) % count],
        step,
        index: count > 0 ? step % count : 0,
        cycle: count > 0 ? Math.floor(step / count) + 1 : 1,
        cycles,
        elapsed: Math.min(elapsed, total),
        total
    };
}

/** El tiempo de un temporizador en un momento (en la hora del servidor). */
export function getTimerTime(timer: Timer, run: TimerRun | undefined, now: number): TimerTime {
    const added = run?.added ?? 0;

    if (timer.kind === "until") {
        const at = target(timer, now);
        const left = at === null ? 0 : at + added - now;

        return { ms: Math.max(0, left), elapsed: 0, finished: at !== null && left <= 0 };
    }

    if (timer.kind === "pomodoro") {
        const { elapsed, total } = getSection(timer, run, now);

        return { ms: total - elapsed, elapsed, finished: run !== undefined && run.status !== "idle" && elapsed >= total };
    }

    const counted = getCounted(run, now);

    if (timer.kind === "stopwatch") return { ms: Math.max(0, counted + added), elapsed: counted, finished: false };

    const total = Math.max(0, timer.seconds * SECOND + added);
    const elapsed = Math.min(counted, total);

    return { ms: total - elapsed, elapsed, finished: run !== undefined && run.status !== "idle" && elapsed >= total };
}

/** El estado de ahora: el servidor no avisa cuando una cuenta atrás llega a cero. */
export const getTimerStatus = (timer: Timer, run: TimerRun | undefined, now: number): TimerStatus =>
    countsDown(timer.kind) && getTimerTime(timer, run, now).finished ? "finished" : (run?.status ?? "idle");

/** Si un directo extensible ya dura lo máximo: no se le puede añadir más, ni con eventos ni a mano. */
export const isAtLimit = (timer: Timer, run: TimerRun | undefined) =>
    timer.kind === "extensible" &&
    timer.maxSeconds > 0 &&
    timer.seconds * SECOND + (run?.added ?? 0) >= timer.maxSeconds * SECOND;

/** Lo que no ha sonado en este tiempo (el PC estaba suspendido, por ejemplo) ya no suena. */
const LATE_MS = 10 * SECOND;

/**
 * El sonido de lo que ha terminado entre dos momentos, o `null`. `before` es lo que se sabía en el primero: si se
 * restablece o se pasa de sección a mano, no ha terminado nada.
 */
export function getEndedSound(
    timer: Timer,
    before: { run: TimerRun | undefined; now: number },
    run: TimerRun | undefined,
    now: number
): TimerSound | null {
    if (now <= before.now || now - before.now > LATE_MS) return null;

    const ended = (at: TimerRun | undefined) =>
        !getTimerTime(timer, before.run, before.now).finished && getTimerTime(timer, at, now).finished;

    if (timer.kind === "pomodoro") {
        if (before.run?.status !== "running") return null;

        const from = getSection(timer, before.run, before.now);
        const to = getSection(timer, before.run, now);
        const section = to.step > from.step ? timer.sections[(to.step - 1) % timer.sections.length] : to.section;

        return (to.step > from.step || ended(before.run)) && section?.sound ? section : null;
    }

    // También si se ha quedado a cero al quitarle tiempo
    const silent = !timer.playSound || !timer.sound || !(countsDown(timer.kind) || timer.kind === "until");

    return !silent && ended(run) ? timer : null;
}

/** Los días, las horas, los minutos y los segundos de un tiempo. Hacia atrás se redondea hacia arriba: acaba en cero. */
export function splitTime(ms: number, down: boolean, unit = SECOND) {
    const total = (down ? Math.ceil(ms / unit) : Math.floor(ms / unit)) * unit;

    return {
        days: Math.floor(total / DAY),
        hours: Math.floor((total % DAY) / HOUR),
        minutes: Math.floor((total % HOUR) / MINUTE),
        seconds: Math.floor((total % MINUTE) / SECOND)
    };
}

/** Las variables de un tiempo, de mayor a menor. */
export const DURATION_VARIABLES = ["{d}", "{hh}", "{h}", "{min}", "{m}", "{seg}", "{s}", "{dec}", "{mil}"];

const DURATION_VARIABLE = /\{(d|hh|h|min|m|seg|s|dec|mil)\}/g;

const UNITS: Record<string, number> = {
    d: DAY,
    hh: HOUR,
    h: HOUR,
    min: MINUTE,
    m: MINUTE,
    seg: SECOND,
    s: SECOND,
    dec: SECOND / 10,
    mil: 1
};

const getUnits = (format: string) => Array.from(format.matchAll(DURATION_VARIABLE), match => UNITS[match[1]]);

/**
 * Un tiempo con un formato («[{d}d ]{hh}:{min}:{seg}»). La mayor unidad que tenga lleva también las que no están: sin
 * `{d}`, las horas pasan de 24. Lo que va entre corchetes solo sale cuando el tiempo llega a la unidad que contiene.
 */
export function formatDuration(ms: number, format: string, down = false) {
    const units = getUnits(format);

    if (units.length === 0) return format;

    const smallest = Math.min(...units);
    const total = (down ? Math.ceil(ms / smallest) : Math.floor(ms / smallest)) * smallest;

    // Lo que no sale tampoco cuenta: si se ocultan los días, es que no hay
    const shown = format.replace(/\[([^[\]]*)\]/g, (all, part: string) => {
        const inside = getUnits(part);

        if (inside.length === 0) return all;

        return total >= Math.max(...inside) ? part : "";
    });

    const values: Record<string, string> = {};
    let rest = total;

    for (const unit of [DAY, HOUR, MINUTE, SECOND]) {
        if (!units.includes(unit)) continue;

        const value = Math.floor(rest / unit);
        rest -= value * unit;

        for (const [key, size] of Object.entries(UNITS)) {
            if (size === unit) values[key] = key.length > 1 ? pad(value) : String(value);
        }
    }

    // Las décimas y las milésimas son las del segundo, aunque no salga
    values.dec = String(Math.floor((rest % SECOND) / 100));
    values.mil = pad(Math.floor(rest % SECOND), 3);

    return shown.replace(DURATION_VARIABLE, (_, key: string) => values[key]);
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

    return finished && timer.finishedText ? timer.finishedText : formatDuration(ms, timer.format, timer.kind !== "stopwatch");
}

/** Cuánto falta para que pueda cambiar el texto: las milésimas, en cada fotograma; el resto, diez veces por segundo. */
export const getTick = (format: string) => (format.includes("{mil}") ? 16 : 100);

/** «+5:00»: el tiempo que se ha añadido (o quitado). */
export function formatAdded(ms: number) {
    const time = formatDuration(Math.abs(ms), "[{d}d ][{h}:]{min}:{seg}");

    return `${ms < 0 ? "−" : "+"}${time}`;
}
