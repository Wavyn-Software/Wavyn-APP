// src/components/Controls/ComponentList.tsx

import {
    Bell,
    Calendar,
    ChartNoAxesColumnIncreasing,
    ChevronDown,
    type LucideIcon,
    MessagesSquare,
    Share2,
    TrendingUp,
    Tv,
    Volume2
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { t } from "@wavyn/core/i18n";

import ControlUrls from "@/components/Controls/ControlUrls";
import TimerUrls from "@/components/Controls/TimerUrls";
import { type ComponentId, type Control, type ControlGroup, groupControls } from "@/lib/controls";
import { TIMER_ICONS } from "@/lib/selectIcons";
import { getTimerKindName, type TimerKind } from "@/shared/models/TimersSettings";

const COMPONENTS: Record<ComponentId, { icon: LucideIcon; name: () => string }> = {
    alerts: { icon: Bell, name: () => t("app.getMetadata.alerts") },
    tts: { icon: Volume2, name: () => t("app.overlayRegistry.tts") },
    event: { icon: Calendar, name: () => t("app.connectionsOverview.events") },
    "social-media": { icon: Share2, name: () => t("app.overlayRegistry.socialMedia") },
    chat: { icon: MessagesSquare, name: () => t("app.controlsPage.sharedChat") },
    polls: { icon: ChartNoAxesColumnIncreasing, name: () => t("pollsSection.polls") },
    predictions: { icon: TrendingUp, name: () => t("pollsSection.predictions") },
    channel: { icon: Tv, name: () => t("app.controlsPage.channel") }
};

/** El color de su estado. */
type Tone = "on" | "paused" | "off";

/** El icono y el nombre de un componente o de un tipo de temporizador. */
function getLabel({ id, timers }: ControlGroup) {
    if (timers) return { icon: TIMER_ICONS[id as TimerKind], name: getTimerKindName(id as TimerKind) };

    const { icon, name } = COMPONENTS[id as ComponentId];

    return { icon, name: name() };
}

/** Cómo está ahora: el de su control principal; en los temporizadores, si hay alguno en marcha o en pausa. */
function getState({ id, timers, controls }: ControlGroup): [string, Tone] | null {
    if (timers) {
        if (controls.some(control => control.on)) return [t("app.timers.running"), "on"];

        return controls.some(control => control.status === "paused") ? [t("app.timers.paused"), "paused"] : null;
    }

    const on = controls[0]?.on ?? null;

    if (on === null || id === "chat") return null;
    if (id === "alerts") return on ? [t("app.alertCard.playing"), "on"] : [t("app.pendingAlerts.paused"), "paused"];
    if (id === "tts") return on ? [t("app.controlsPage.on"), "on"] : [t("app.controlsPage.off"), "off"];

    return on ? [t("app.controlsPage.visible"), "on"] : [t("app.controlsPage.hidden"), "off"];
}

/** Todos los componentes que se pueden controlar: solo uno desplegado, que se pliega al hacer clic fuera. */
export default function ComponentList({ controls }: Readonly<{ controls: Control[] }>) {
    const [open, setOpen] = useState<string | null>(null);
    /** El clic es dentro de un componente; los menús de sus selects también cuentan, aunque se dibujen aparte. */
    const inside = useRef(false);

    useEffect(() => {
        // Antes de que llegue a ningún componente: los de dentro lo marcan (onClickCapture)
        function start() {
            inside.current = false;
        }

        function end() {
            if (!inside.current) setOpen(null);
        }

        globalThis.addEventListener("click", start, true);
        globalThis.addEventListener("click", end);

        return () => {
            globalThis.removeEventListener("click", start, true);
            globalThis.removeEventListener("click", end);
        };
    }, []);

    return (
        <div className="controls-list">
            {groupControls(controls).map(group => {
                const { icon: Icon, name } = getLabel(group);
                const state = getState(group);
                const expanded = open === group.id;

                return (
                    <div
                        key={group.id}
                        className={`controls-item ${expanded ? "controls-item--open" : ""}`}
                        onClickCapture={() => {
                            inside.current = true;
                        }}
                    >
                        <button
                            type="button"
                            className="controls-item__header"
                            aria-expanded={expanded}
                            onClick={() => setOpen(expanded ? null : group.id)}
                        >
                            <Icon size={17} />

                            <strong>{name}</strong>

                            {group.timers && <span className="controls-item__kind">{t("app.controlsPage.timer")}</span>}

                            {state && (
                                <span className={`controls-item__state controls-item__state--${state[1]}`}>{state[0]}</span>
                            )}

                            <ChevronDown
                                size={16}
                                className="controls-item__arrow"
                            />
                        </button>

                        {expanded && (
                            <div className="controls-item__content">
                                {group.timers ? (
                                    <TimerUrls timers={group.controls} />
                                ) : (
                                    group.controls.map(control => (
                                        <ControlUrls
                                            key={control.id}
                                            control={control}
                                            title={
                                                group.controls.length > 1 && control.kind === "switch" ? control.name : undefined
                                            }
                                        />
                                    ))
                                )}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
