// shared/models/TimersSettings.ts

import { t } from "@wavyn/core/i18n";
import type { HorizontalAlignment } from "@wavyn/core/shared/Alignment";
import { type CustomOverlaySettings, DEFAULT_CUSTOM_OVERLAY_SETTINGS } from "@/shared/models/CustomOverlaySettings";

/** `until`: hasta una fecha. `extensible`: una cuenta atrás que se alarga con los eventos del directo. */
export const TIMER_KINDS = ["stopwatch", "countdown", "until", "clock", "extensible"] as const;

export type TimerKind = (typeof TIMER_KINDS)[number];

/** Hasta qué unidad se cuenta; con `auto`, las horas y los días solo salen si hacen falta. */
export const TIMER_FORMATS = ["auto", "days", "hours", "minutes", "seconds"] as const;

export type TimerFormat = (typeof TIMER_FORMATS)[number];

export interface TimerReward {
    platform: string;
    id: string;
    seconds: number;
}

/** Los segundos que añade cada evento a un temporizador extensible (los suma desktop/src/server/timers.rs). */
export interface TimerEvents {
    subscribe: number;
    subscribeTier2: number;
    subscribeTier3: number;
    subscribePrime: number;
    /** Por cada suscripción regalada. */
    subscribeGifted: number;
    /** Por cada 100. */
    bits: number;
    /** Por cada 100. */
    kicks: number;
    /** Por cada unidad de la moneda. */
    tip: number;
    follow: number;
    raid: number;
    rewards: TimerReward[];
}

export interface TimerStyle {
    fontId: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    color: string;
    align: HorizontalAlignment;
}

export interface Timer {
    id: string;
    /** Su nombre en las direcciones (la del overlay y las de /api/timers): lo elige el usuario. */
    slug: string;
    name: string;
    kind: TimerKind;
    visible: boolean;

    /** La duración de una cuenta atrás. */
    seconds: number;

    /** Hasta cuándo (`until`); sin fecha, hasta esa hora de hoy. */
    date: string;
    time: string;
    /** De `until` y `clock`; vacía, la de este PC. */
    timeZone: string;

    format: TimerFormat;
    decimals: 0 | 1 | 3;
    /** El de la hora local (`formatClock`). */
    clockFormat: string;
    finishedText: string;

    events: TimerEvents;
    /** Lo que puede durar como mucho con los eventos; 0, sin límite. */
    maxSeconds: number;
    addWhilePaused: boolean;
    addWhileIdle: boolean;
    showAdded: boolean;

    /** Los segundos de los botones del panel que añaden y quitan tiempo, de menor a mayor. */
    steps: number[];

    style: TimerStyle;

    /** Diseño propio con HTML, CSS y JavaScript (/custom/timers). */
    custom: CustomOverlaySettings;
}

export interface TimersSettings {
    timers: Timer[];
}

export const MAX_TIMER_STEPS = 6;

export const DEFAULT_TIMERS_SETTINGS: TimersSettings = { timers: [] };

export const DEFAULT_TIMER: Omit<Timer, "id" | "slug" | "name" | "kind"> = {
    visible: true,
    seconds: 300,
    date: "",
    time: "",
    timeZone: "",
    format: "auto",
    decimals: 0,
    clockFormat: "{HH}:{min}",
    finishedText: "",
    events: {
        subscribe: 300,
        subscribeTier2: 600,
        subscribeTier3: 1500,
        subscribePrime: 300,
        subscribeGifted: 300,
        bits: 60,
        kicks: 60,
        tip: 60,
        follow: 0,
        raid: 0,
        rewards: []
    },
    maxSeconds: 0,
    addWhilePaused: false,
    addWhileIdle: false,
    showAdded: true,
    steps: [60, 300, 900],
    style: {
        fontId: "",
        fontFamily: "Arial",
        fontSize: 72,
        fontWeight: 700,
        color: "#ffffff",
        align: "center"
    },
    custom: DEFAULT_CUSTOM_OVERLAY_SETTINGS
};

const KIND_DEFAULTS: Partial<Record<TimerKind, Partial<Timer>>> = {
    until: { format: "days" },
    extensible: { seconds: 4 * 3600, format: "hours" }
};

/** Los valores de un temporizador nuevo de ese tipo. */
export const getTimerDefaults = (kind: TimerKind) => ({ ...DEFAULT_TIMER, ...KIND_DEFAULTS[kind] });

export function getTimerKindName(kind: TimerKind) {
    return {
        stopwatch: t("app.timers.stopwatch"),
        countdown: t("app.timers.countdown"),
        until: t("app.timers.until"),
        clock: t("app.timers.clock"),
        extensible: t("app.timers.extensible")
    }[kind];
}

/** Un temporizador guardado, con los valores que le falten (los de una versión anterior). */
export function readTimer(timer: Timer): Timer {
    const defaults = getTimerDefaults(timer.kind);

    return {
        ...defaults,
        ...timer,
        slug: timer.slug || timer.id,
        events: { ...defaults.events, ...timer.events },
        style: { ...defaults.style, ...timer.style },
        custom: { ...defaults.custom, ...timer.custom }
    };
}

const SLUGS: Record<TimerKind, string> = {
    stopwatch: "chrono",
    countdown: "countdown",
    until: "date",
    clock: "clock",
    extensible: "extensible"
};

/** Lo que vale en una dirección: «Mi Crono» → «mi-crono». */
export const cleanSlug = (text: string) =>
    text
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40)
        .replace(/-+$/, "");

/** Si otro temporizador ya usa ese nombre en sus direcciones (o es su id, que también vale en ellas). */
export const isSlugTaken = (slug: string, others: readonly Timer[]) =>
    others.some(timer => timer.slug === slug || timer.id === slug);

/** El primero libre de su tipo: `chrono1`, `chrono2`... */
export function getDefaultSlug(kind: TimerKind, others: readonly Timer[]) {
    let number = 1;
    while (isSlugTaken(`${SLUGS[kind]}${number}`, others)) number++;

    return `${SLUGS[kind]}${number}`;
}

export function createTimer(kind: TimerKind, timers: readonly Timer[]): Timer {
    const ids = new Set(timers.map(timer => timer.id));
    const names = new Set(timers.map(timer => timer.name));
    const name = getTimerKindName(kind);

    let id: string;
    do id = Math.random().toString(36).slice(2, 8);
    while (id.length < 6 || ids.has(id));

    let number = 1;
    while (names.has(number === 1 ? name : `${name} ${number}`)) number++;

    return {
        ...getTimerDefaults(kind),
        id,
        slug: getDefaultSlug(kind, timers),
        name: number === 1 ? name : `${name} ${number}`,
        kind
    };
}
