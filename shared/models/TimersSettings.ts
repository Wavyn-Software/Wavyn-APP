// shared/models/TimersSettings.ts

import { t } from "@wavyn/core/i18n";
import type { HorizontalAlignment } from "@wavyn/core/shared/Alignment";
import { type CustomOverlaySettings, DEFAULT_CUSTOM_OVERLAY_SETTINGS } from "@/shared/models/CustomOverlaySettings";

/** `until`: hasta una fecha. `extensible`: una cuenta atrás que se alarga con los eventos del directo. */
export const TIMER_KINDS = ["stopwatch", "countdown", "until", "clock", "extensible"] as const;

export type TimerKind = (typeof TIMER_KINDS)[number];

export interface TimerReward {
    platform: string;
    id: string;
    seconds: number;
}

/** `each`: por cada cantidad. `range`: un tiempo fijo, según hasta dónde llega. */
export type TimerAmountMode = "each" | "range";

/** Desde qué cantidad vale, por cada cuánto (solo en `each`) y los segundos que añade. */
export interface TimerAmountRule {
    from: number;
    each: number;
    seconds: number;
}

/** El tiempo que añaden unos bits o unos KICKs: cuenta solo la regla más alta a la que llegan. */
export interface TimerAmount {
    mode: TimerAmountMode;
    each: TimerAmountRule[];
    range: TimerAmountRule[];
}

/** Los segundos que añade cada evento a un temporizador extensible (los suma desktop/src/server/timers.rs). */
export interface TimerEvents {
    subscribe: number;
    subscribeTier2: number;
    subscribeTier3: number;
    subscribePrime: number;
    /** Por cada suscripción regalada. */
    subscribeGifted: number;
    bits: TimerAmount;
    kicks: TimerAmount;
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

/** Cómo se ve un tiempo en su overlay. */
export interface TimerView {
    /** Con las variables de `formatDuration`: «[{d}d ]{hh}:{min}:{seg}». */
    format: string;
    style: TimerStyle;

    /** Diseño propio con HTML, CSS y JavaScript (/custom/timers). */
    custom: CustomOverlaySettings;
}

export interface Timer extends TimerView {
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

    /** El segundo overlay de un directo extensible, con el tiempo que lleva: tiene su propio aspecto. */
    elapsed: TimerView;
}

export interface TimersSettings {
    timers: Timer[];
}

export const MAX_TIMER_STEPS = 6;
export const MAX_TIMER_AMOUNT_RULES = 10;

export const DEFAULT_TIMERS_SETTINGS: TimersSettings = { timers: [] };

const DEFAULT_AMOUNT: TimerAmount = {
    mode: "each",
    each: [{ from: 1, each: 100, seconds: 60 }],
    range: [
        { from: 100, each: 1, seconds: 60 },
        { from: 500, each: 1, seconds: 300 },
        { from: 1000, each: 1, seconds: 600 }
    ]
};

const DEFAULT_VIEW: TimerView = {
    format: "[{d}d ][{h}:]{min}:{seg}",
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

export const DEFAULT_TIMER: Omit<Timer, "id" | "slug" | "name" | "kind"> = {
    ...DEFAULT_VIEW,
    visible: true,
    seconds: 300,
    date: "",
    time: "",
    timeZone: "",
    clockFormat: "{hh}:{min}",
    finishedText: "",
    events: {
        subscribe: 300,
        subscribeTier2: 600,
        subscribeTier3: 1500,
        subscribePrime: 300,
        subscribeGifted: 300,
        bits: DEFAULT_AMOUNT,
        kicks: DEFAULT_AMOUNT,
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
    elapsed: { ...DEFAULT_VIEW, format: "{hh}:{min}:{seg}" }
};

const KIND_DEFAULTS: Partial<Record<TimerKind, Partial<Timer>>> = {
    until: { format: "[{d}d ]{hh}:{min}:{seg}" },
    extensible: { seconds: 4 * 3600, format: "{hh}:{min}:{seg}" }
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

/** Lo que se elegía en una lista hasta la 1.12.0, con los decimales aparte. */
const OLD_FORMATS: Record<string, string> = {
    auto: "[{d}d ][{h}:]{min}:{seg}",
    days: "[{d}d ]{hh}:{min}:{seg}",
    hours: "{hh}:{min}:{seg}",
    minutes: "{min}:{seg}",
    seconds: "{s}"
};

function readFormat(format: string, decimals: number | undefined) {
    if (!Object.hasOwn(OLD_FORMATS, format)) return format;

    return OLD_FORMATS[format] + (decimals === 3 ? ".{mil}" : decimals === 1 ? ".{dec}" : "");
}

/** Hasta la 1.14.0 eran solo los segundos por cada 100. */
const readAmount = (saved: TimerAmount | number | undefined): TimerAmount =>
    typeof saved === "number"
        ? { ...DEFAULT_AMOUNT, each: [{ from: 1, each: 100, seconds: saved }] }
        : { ...DEFAULT_AMOUNT, ...saved };

/** Las reglas de menor a mayor, sin dos que empiecen en la misma cantidad. */
export function sortAmountRules(rules: readonly TimerAmountRule[]) {
    let next = 1;

    return [...rules]
        .sort((a, b) => a.from - b.from)
        .map(rule => {
            const from = Math.max(next, Math.floor(rule.from) || 1);
            next = from + 1;

            return { ...rule, from, each: Math.max(1, Math.floor(rule.each) || 1) };
        });
}

/** Un temporizador guardado, con los valores que le falten (los de una versión anterior). */
export function readTimer(saved: Timer & { decimals?: number }): Timer {
    const { decimals, ...timer } = saved;
    const defaults = getTimerDefaults(timer.kind);
    const format = readFormat(timer.format ?? defaults.format, decimals);

    return {
        ...defaults,
        ...timer,
        format,
        slug: timer.slug || timer.id,
        events: {
            ...defaults.events,
            ...timer.events,
            bits: readAmount(timer.events?.bits),
            kicks: readAmount(timer.events?.kicks)
        },
        style: { ...defaults.style, ...timer.style },
        custom: { ...defaults.custom, ...timer.custom },
        // Sin los suyos, los del otro: hasta la 1.12.0 los compartían
        elapsed: {
            format: timer.elapsed?.format ?? format,
            style: { ...defaults.elapsed.style, ...(timer.elapsed?.style ?? timer.style) },
            custom: { ...defaults.elapsed.custom, ...(timer.elapsed?.custom ?? timer.custom) }
        }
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
