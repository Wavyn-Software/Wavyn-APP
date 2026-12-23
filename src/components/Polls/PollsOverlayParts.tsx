// src/components/Polls/PollsOverlayParts.tsx
//
// Lo común de los overlays de la encuesta (src/routes/(overlay)/polls) y de la predicción
// (src/routes/(overlay)/predictions): la consulta a Twitch, los momentos de cada una y las filas con sus barras.

import { motion } from "framer-motion";
import { type CSSProperties, useEffect, useRef, useState } from "react";

import { apiRequest } from "@wavyn/core/lib/api";

import type { Polls } from "@wavyn/core/shared/Polls";
import type { PollsOrder, PollsOverlaySettings, PollsTextStyle } from "@/shared/models/PollsOverlaySettings";

/** Cada cuánto se pregunta a Twitch por la encuesta y la predicción. */
export const REFRESH_MS = 3000;

/** Los colores de los resultados de una predicción en Twitch. */
export const OUTCOME_COLORS: Record<string, string> = { BLUE: "#387AFF", PINK: "#F5009B" };

/** Al reordenarse (la más votada primero) cada opción se desliza a su sitio. */
const ROW_TRANSITION = { type: "spring", stiffness: 260, damping: 28 } as const;

export const CARD_MOTION = {
    initial: { opacity: 0, y: 14, scale: 0.97 },
    animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.35, ease: "easeOut" } },
    exit: { opacity: 0, y: -10, scale: 0.95, transition: { duration: 0.45, ease: "easeIn" } }
} as const;

/**
 * En qué momento está lo que se muestra: en curso; la encuesta terminada; las apuestas de la predicción cerradas;
 * la predicción resuelta (con el ganador) o cancelada.
 */
export type Phase = "live" | "ended" | "locked" | "resolved" | "canceled";

export const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export const formatNumber = (value: number) => value.toLocaleString("es-ES");

export const percent = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);

/** Segundos que le quedan (encuesta) o a las apuestas (predicción); 0 si ya han pasado. */
export function remaining(startedAt: string | null, seconds: number, now: number) {
    if (!startedAt) return 0;

    return Math.max(0, Math.round((Date.parse(startedAt) + seconds * 1000 - now) / 1000));
}

export function textStyle(style: PollsTextStyle): CSSProperties {
    return {
        fontFamily: style.fontFamily,
        fontSize: `${style.fontSize}px`,
        fontWeight: style.fontWeight,
        color: style.color
    };
}

/** El fondo con su opacidad (#RRGGBB + alfa). */
export function background(color: string, opacity: number) {
    const alpha = Math.round(Math.min(1, Math.max(0, opacity)) * 255)
        .toString(16)
        .padStart(2, "0");

    return /^#[0-9a-f]{6}$/i.test(color) ? `${color}${alpha}` : color;
}

/** En el orden en que se crearon o, con más de dos y los resultados a la vista, de más a menos votada. */
export function ordered<T>(items: T[], order: PollsOrder, hidden: boolean, value: (item: T) => number) {
    if (order !== "ranking" || hidden || items.length <= 2) return items;

    return items
        .map((item, index) => ({ item, index }))
        .sort((a, b) => value(b.item) - value(a.item) || a.index - b.index)
        .map(({ item }) => item);
}

/**
 * Lo que se ha visto de cada encuesta o predicción: desde cuándo está en su estado actual y por qué estados ha
 * pasado. Los resultados solo aparecen de las que se vieron en curso: al abrir el overlay no sale una antigua.
 */
export function useStatusHistory(item: { id: string; status: string } | null | undefined) {
    const since = useRef(new Map<string, number>());
    const seen = useRef(new Map<string, Set<string>>());

    if (!item) return null;

    const key = `${item.id}:${item.status}`;
    if (!since.current.has(key)) since.current.set(key, Date.now());

    const statuses = seen.current.get(item.id) ?? new Set<string>();
    statuses.add(item.status);
    seen.current.set(item.id, statuses);

    return {
        since: since.current.get(key) ?? Date.now(),
        seen: (...names: string[]) => names.some(name => statuses.has(name))
    };
}

interface RowProps {
    title: string;
    share: number;
    value: string;
    color: string;
    hidden: boolean;
    winner?: boolean;
    loser?: boolean;
    style: CSSProperties;
}

export function OptionRow({ title, share, value, color, hidden, winner, loser, style }: Readonly<RowProps>) {
    const className = [
        "polls-overlay__option",
        winner && "polls-overlay__option--winner",
        loser && "polls-overlay__option--loser"
    ]
        .filter(Boolean)
        .join(" ");

    return (
        <motion.li
            layout="position"
            transition={ROW_TRANSITION}
            className={className}
            style={{ ...style, "--bar-color": color } as CSSProperties}
        >
            <span
                className="polls-overlay__bar"
                style={{ width: hidden ? 0 : `${share}%` }}
            />
            <span className="polls-overlay__option-title">{title}</span>
            {!hidden && <span className="polls-overlay__option-value">{value}</span>}
        </motion.li>
    );
}

export type StatusHistory = ReturnType<typeof useStatusHistory>;

/** La encuesta y la predicción de Twitch, consultadas cada pocos segundos, y la hora (para las cuentas atrás). */
export function useTwitchPolls() {
    const [polls, setPolls] = useState<Polls | null>(null);
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            try {
                const data = await apiRequest<Polls>("/api/twitch/polls");
                if (!cancelled) setPolls(data);
            } catch {
                // Sin conexión con Twitch: se vuelve a intentar
            }
        };

        void load();
        const refresh = window.setInterval(() => void load(), REFRESH_MS);
        const clock = window.setInterval(() => setNow(Date.now()), 1000);

        return () => {
            cancelled = true;
            window.clearInterval(refresh);
            window.clearInterval(clock);
        };
    }, []);

    return { polls, now };
}

/** Las variables CSS del overlay: el ancho y el fondo de la tarjeta y el color del efecto al terminar. */
export function overlayStyle(settings: PollsOverlaySettings) {
    return {
        "--card-width": `${settings.width}px`,
        "--card-background": background(settings.backgroundColor, settings.backgroundOpacity),
        "--accent-color": settings.accentColor
    } as CSSProperties;
}
