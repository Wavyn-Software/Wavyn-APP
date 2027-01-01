// shared/models/TimersSettings.ts

import { t } from "@wavyn/core/i18n";
import type { HorizontalAlignment } from "@wavyn/core/shared/Alignment";
import { type CustomDesign, getDesigns } from "@/shared/models/customDesigns";
import { type CustomOverlaySettings, DEFAULT_CUSTOM_OVERLAY_SETTINGS } from "@/shared/models/CustomOverlaySettings";

/**
 * `until`: hasta una fecha. `extensible`: una cuenta atrás que se alarga con los eventos del directo. `pomodoro`: varias
 * secciones, una cuenta atrás detrás de otra.
 */
export const TIMER_KINDS = ["stopwatch", "countdown", "until", "clock", "extensible", "pomodoro"] as const;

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

/** El sonido de una cuenta atrás al terminar: un archivo de la biblioteca, o vacío, ninguno. */
export interface TimerSound {
    sound: string;
    /** De 0 a 1. */
    soundVolume: number;
}

/** Una cuenta atrás de un pomodoro. */
export interface TimerSection extends TimerSound {
    id: string;
    name: string;
    seconds: number;
}

export interface TimerStyle {
    fontId: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    color: string;
    align: HorizontalAlignment;
    /** Entre los caracteres, en % del tamaño: en negativo, más juntos. */
    letterSpacing: number;
}

/** Cómo se ve un tiempo en su overlay. */
export interface TimerView {
    /** Con las variables de `formatDuration`: «[{d}d ]{hh}:{min}:{seg}». */
    format: string;
    style: TimerStyle;

    /** Uno de los diseños de su tipo, `STANDARD_DESIGN` (el de sus ajustes) o vacío, el que esté en uso en su tipo. */
    design: string;
}

export interface Timer extends TimerView, TimerSound {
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
    /** Lo que puede durar como mucho un extensible; 0, sin límite. */
    maxSeconds: number;
    addWhilePaused: boolean;
    addWhileIdle: boolean;
    showAdded: boolean;

    /** Los segundos de los botones del panel que añaden y quitan tiempo, de menor a mayor. */
    steps: number[];

    /** Si suena al llegar a cero (`sound`); en un pomodoro, cada sección tiene el suyo. */
    playSound: boolean;

    /** Las de un pomodoro, en orden. */
    sections: TimerSection[];
    /** Si al terminar la última sección vuelve a la primera. */
    loop: boolean;
    /** Las veces que se hacen todas las secciones, con `loop`; 0, sin fin. */
    cycles: number;
    /** Encima del tiempo, el nombre de la sección, y el número del ciclo. */
    showSection: boolean;
    showCycle: boolean;

    /** El segundo overlay de un directo extensible, con el tiempo que lleva: tiene su propio aspecto. */
    elapsed: TimerView;
}

/** De qué son los diseños: de un tipo de temporizador o del segundo overlay de los extensibles. */
export const TIMER_DESIGN_TYPES = [...TIMER_KINDS, "elapsed"] as const;

export type TimerDesignType = (typeof TIMER_DESIGN_TYPES)[number];

export interface TimersSettings {
    /** Los diseños con HTML, CSS y JavaScript de cada tipo (/custom/timers): no se borran con los temporizadores. */
    custom: Partial<Record<TimerDesignType, CustomOverlaySettings>>;
    timers: Timer[];
}

export const STANDARD_DESIGN = "@standard";

export const MAX_TIMER_STEPS = 6;
export const MAX_TIMER_AMOUNT_RULES = 10;
export const MAX_TIMER_SECTIONS = 20;

export const DEFAULT_TIMERS_SETTINGS: TimersSettings = { custom: {}, timers: [] };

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
        align: "center",
        letterSpacing: 0
    },
    design: ""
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
    playSound: false,
    sound: "",
    soundVolume: 1,
    sections: [],
    loop: true,
    cycles: 4,
    showSection: true,
    showCycle: true,
    elapsed: { ...DEFAULT_VIEW, format: "{hh}:{min}:{seg}" }
};

const KIND_DEFAULTS: Partial<Record<TimerKind, Partial<Timer>>> = {
    until: { format: "[{d}d ]{hh}:{min}:{seg}" },
    extensible: { seconds: 4 * 3600, format: "{hh}:{min}:{seg}" }
};

/** Los valores de un temporizador nuevo de ese tipo. */
export const getTimerDefaults = (kind: TimerKind) => ({ ...DEFAULT_TIMER, ...KIND_DEFAULTS[kind] });

const getRandomId = () => Math.random().toString(36).slice(2, 8).padEnd(6, "0");

export const createTimerSection = (name: string, seconds: number): TimerSection => ({
    id: getRandomId(),
    name,
    seconds,
    sound: "",
    soundVolume: 1
});

/** Las secciones de un pomodoro nuevo: 25 minutos y 5 de descanso. */
export const getDefaultSections = () => [
    createTimerSection(t("app.timers.sectionWork"), 25 * 60),
    createTimerSection(t("app.timers.sectionRest"), 5 * 60)
];

export function getTimerKindName(kind: TimerKind) {
    return {
        stopwatch: t("app.timers.stopwatch"),
        countdown: t("app.timers.countdown"),
        until: t("app.timers.until"),
        clock: t("app.timers.clock"),
        extensible: t("app.timers.extensible"),
        pomodoro: t("app.timers.pomodoro")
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

/** Hasta la 1.14.0, cada temporizador tenía sus propios diseños. */
type SavedView = TimerView & { custom?: CustomOverlaySettings };
type SavedTimer = Timer & SavedView & { decimals?: number; elapsed?: SavedView };

/** Un temporizador guardado, con los valores que le falten (los de una versión anterior). */
function readTimer(saved: SavedTimer): Timer {
    const { decimals, custom: _custom, ...timer } = saved;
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
        // Sin los suyos, los del otro: hasta la 1.12.0 los compartían
        elapsed: {
            format: timer.elapsed?.format ?? format,
            style: { ...defaults.elapsed.style, ...(timer.elapsed?.style ?? timer.style) },
            design: timer.elapsed?.design ?? ""
        }
    };
}

/** Pasa a cada tipo los diseños que tenían sus temporizadores. Cada uno sigue viéndose igual. */
function moveDesigns(type: TimerDesignType, views: { timer: Timer; view: TimerView; custom?: CustomOverlaySettings }[]) {
    const designs: CustomDesign[] = [];

    for (const { timer, view, custom } of views) {
        view.design = STANDARD_DESIGN;
        if (!custom) continue;

        const own = getDesigns({ ...DEFAULT_CUSTOM_OVERLAY_SETTINGS, ...custom });

        for (const { id, name, html, css, js } of own.designs) {
            const used = custom.isCustom && id === own.current.id;
            if (!used && !html && !css && !js) continue;

            let design = designs.find(other => other.html === html && other.css === css && other.js === js);
            if (!design) {
                design = { id: `${type}-${timer.id}-${id}`, name: name || timer.name, html, css, js };
                designs.push(design);
            }
            if (used) view.design = design.id;
        }
    }

    if (designs.length === 0) {
        for (const { view } of views) view.design = "";

        return undefined;
    }

    // En uso en su tipo, el del primero; los que tienen otro, lo conservan
    const first = views[0].view.design;
    const { id, html, css, js } = designs.find(design => design.id === first) ?? designs[0];

    for (const { view } of views) if (view.design === first) view.design = "";

    return { isCustom: first !== STANDARD_DESIGN, html, css, js, designs, designId: id };
}

/** Los ajustes guardados, con los valores que les falten y los diseños en su tipo. */
export function readTimersSettings(saved: TimersSettings): TimersSettings {
    const items = saved.timers.map((old: SavedTimer) => ({ old, timer: readTimer(old) }));
    const custom = { ...saved.custom };

    for (const type of TIMER_DESIGN_TYPES) {
        const views = items
            .filter(({ old, timer }) => old.design === undefined && timer.kind === (type === "elapsed" ? "extensible" : type))
            .map(({ old, timer }) =>
                type === "elapsed"
                    ? { timer, view: timer.elapsed, custom: old.elapsed?.custom ?? old.custom }
                    : { timer, view: timer, custom: old.custom }
            );

        custom[type] ??= moveDesigns(type, views);
        if (!custom[type]) delete custom[type];
    }

    return { custom, timers: items.map(({ timer }) => timer) };
}

export const getTimerCustom = ({ custom }: TimersSettings, type: TimerDesignType): CustomOverlaySettings => ({
    ...DEFAULT_CUSTOM_OVERLAY_SETTINGS,
    ...custom[type]
});

/** El código con el que se ve un temporizador, el de su diseño. */
export function getTimerCode(settings: TimersSettings, type: TimerDesignType, { design }: TimerView): CustomOverlaySettings {
    const custom = getTimerCustom(settings, type);
    if (design === STANDARD_DESIGN) return { ...custom, isCustom: false };

    // Si ya no existe, el que esté en uso en su tipo
    const own = design && getDesigns(custom).designs.find(({ id }) => id === design);

    return own ? { isCustom: true, html: own.html, css: own.css, js: own.js } : custom;
}

const SLUGS: Record<TimerKind, string> = {
    stopwatch: "chrono",
    countdown: "countdown",
    until: "date",
    clock: "clock",
    extensible: "extensible",
    pomodoro: "pomodoro"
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
    do id = getRandomId();
    while (ids.has(id));

    let number = 1;
    while (names.has(number === 1 ? name : `${name} ${number}`)) number++;

    return {
        ...getTimerDefaults(kind),
        ...(kind === "pomodoro" && { sections: getDefaultSections() }),
        id,
        slug: getDefaultSlug(kind, timers),
        name: number === 1 ? name : `${name} ${number}`,
        kind
    };
}
