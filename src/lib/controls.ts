// src/lib/controls.ts
//
// Lo que se puede controlar desde un Stream Deck u otro programa (desktop/src/server/controls.rs), agrupado por componente.

import { TIMER_KINDS, type TimerKind } from "@/shared/models/TimersSettings";

export interface Control {
    id: string;
    kind: "switch" | "timer" | "button";
    name: string;
    /** `null` en los botones, que no tienen estado. */
    on: boolean | null;
    /** Solo en los temporizadores. */
    status?: "idle" | "running" | "paused" | "finished";
    /** Solo en los temporizadores: su tipo. */
    timer?: TimerKind;
    /** Las alertas en espera o la sección del temporizador. */
    text: string | null;
    actions: string[];
}

export interface ControlsState {
    controls: Control[];
}

export type ComponentId = "alerts" | "tts" | "event" | "social-media" | "chat" | "polls" | "predictions" | "channel";

/** Los controles de cada componente; los temporizadores van aparte, por su tipo. */
const COMPONENTS: [ComponentId, string[]][] = [
    ["alerts", ["alerts", "repeat-alert"]],
    ["tts", ["tts"]],
    ["event", ["event"]],
    ["social-media", ["social-media"]],
    ["chat", ["chat-shared", "wa-chat-shared", "lineal-chat-shared", "vertical-chat-shared"]],
    ["polls", ["polls", "polls-results"]],
    ["predictions", ["predictions", "predictions-results"]],
    ["channel", ["clip", "marker", "clear-chat"]]
];

export interface ControlGroup {
    id: ComponentId | TimerKind;
    /** Son los temporizadores de un tipo. */
    timers: boolean;
    controls: Control[];
}

/** Los componentes, con los temporizadores detrás de las alertas. */
export function groupControls(controls: Control[]): ControlGroup[] {
    const groups = COMPONENTS.map(([id, ids]) => ({
        id,
        timers: false,
        controls: ids.flatMap(id => controls.find(control => control.id === id) ?? [])
    })).filter(group => group.controls.length > 0);
    const timers = TIMER_KINDS.map(kind => ({
        id: kind,
        timers: true,
        controls: controls.filter(control => control.timer === kind)
    })).filter(group => group.controls.length > 0);

    return [...groups.slice(0, 1), ...timers, ...groups.slice(1)];
}

export const getControlPath = (control: Control, action: string) => `/api/controls/${control.id}/${action}`;
