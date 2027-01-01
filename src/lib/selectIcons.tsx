// src/lib/selectIcons.tsx
//
// Los iconos de las opciones de los selectores que se repiten en varias páginas.

import {
    AlarmClock,
    CalendarClock,
    Clock,
    Code2,
    History,
    Hourglass,
    LayoutTemplate,
    type LucideIcon,
    Timer,
    TimerReset
} from "lucide-react";
import type { CSSProperties } from "react";

import type { TimerDesignType } from "@/shared/models/TimersSettings";

/** Los de cada tipo de temporizador; `elapsed`, el segundo overlay de los extensibles (el tiempo que lleva). */
export const TIMER_ICONS: Record<TimerDesignType, LucideIcon> = {
    stopwatch: Timer,
    countdown: Hourglass,
    until: CalendarClock,
    clock: Clock,
    extensible: AlarmClock,
    pomodoro: TimerReset,
    elapsed: History
};

/** Un diseño: el de Wavyn o uno con su código. */
export const DESIGN_ICONS = { standard: LayoutTemplate, custom: Code2 };

const weightIcons = new Map<number, (props: { className?: string; style?: CSSProperties }) => React.ReactNode>();

/** Una muestra de cada grosor de letra. */
export function getWeightIcon(weight: number) {
    let icon = weightIcons.get(weight);

    if (!icon) {
        icon = ({ className, style }) => (
            <span
                className={className}
                style={{ ...style, fontWeight: weight }}
                aria-hidden="true"
            >
                Aa
            </span>
        );
        weightIcons.set(weight, icon);
    }

    return icon;
}
