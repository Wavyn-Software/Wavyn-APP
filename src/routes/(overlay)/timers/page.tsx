// src/routes/(overlay)/timers/page.tsx

import { useSearchParams } from "react-router";

import CustomOverlayRenderer from "@/components/CustomOverlay/CustomOverlayRenderer";

import { useFontStyles } from "@/hooks/useFont";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";
import useTimers, { useNow } from "@/hooks/useTimers";

import useEvent from "@/core/events/useEvent";

import {
    getTimerCode,
    readTimersSettings,
    type Timer,
    type TimersSettings,
    type TimerView
} from "@/shared/models/TimersSettings";
import type { CustomOverlaySettings } from "@/shared/models/CustomOverlaySettings";
import type { TimerRun } from "@/shared/models/TimersState";
import { MessageType } from "@/shared/socket/MessageType";

import { customTimerData } from "@/lib/customTimerData";
import { formatAdded, formatDuration, getTick, getTimerText, getTimerTime } from "@/lib/timers";

interface TimerProps {
    timer: Timer;
    run: TimerRun | undefined;
    offset: number;
    /** Lo añadido antes de abrir el overlay no se anuncia. */
    since: number;
    /** El tiempo que lleva, en lugar del que falta (`?view=elapsed`). */
    elapsed: boolean;
    custom: CustomOverlaySettings;
}

/** Un tiempo con los caracteres más juntos, menos los «:» y los «.», que conservan su hueco: si no, tocan las cifras. */
function spaceTime(text: string, letterSpacing: number) {
    if (letterSpacing >= 0) return text;

    return text.split(/([:.])/).map((part, index) =>
        index % 2 ? (
            <span
                key={index}
                style={{ marginInline: `${-letterSpacing / 100}em` }}
            >
                {part}
            </span>
        ) : (
            part
        )
    );
}

function OverlayTimer({ timer, run, offset, since, elapsed, custom }: Readonly<TimerProps>) {
    const view: TimerView = elapsed ? timer.elapsed : timer;
    const now = useNow(offset, getTick(view.format));
    const added = run?.last && run.last.at > since ? run.last : null;

    if (custom.isCustom) {
        return (
            <CustomOverlayRenderer
                type="timers"
                settings={custom}
                live
                data={customTimerData(timer, run, now, added, elapsed)}
            />
        );
    }

    const text = elapsed ? formatDuration(getTimerTime(timer, run, now).elapsed, view.format) : getTimerText(timer, run, now);
    const { align, color, fontFamily, fontSize, fontWeight } = view.style;
    const letterSpacing = `${view.style.letterSpacing / 100}em`;

    return (
        <div
            className={`timers-overlay__timer timers-overlay__timer--${align}`}
            style={{ color, fontFamily, fontSize, fontWeight, letterSpacing }}
        >
            <span className="timers-overlay__value">
                {spaceTime(text, view.style.letterSpacing)}

                {timer.showAdded && added && !elapsed && (
                    <span
                        key={added.at}
                        className="timers-overlay__added"
                        // Con su propio tamaño: si no, hereda los píxeles del tiempo
                        style={{ letterSpacing }}
                    >
                        {spaceTime(formatAdded(added.ms), view.style.letterSpacing)}
                    </span>
                )}
            </span>
        </div>
    );
}

/** Todos los temporizadores visibles o, con `?id=`, uno. */
export default function TimersOverlay() {
    const { settings, loading, updateFromServer } = useOverlaySettingsOf("timers");
    const state = useTimers();
    const [params] = useSearchParams();

    useEvent<TimersSettings>(MessageType.TimersSettingsUpdated, updateFromServer);

    const id = params.get("id");
    const current = readTimersSettings(settings);
    const timers = current.timers.filter(timer => timer.visible && (!id || timer.slug === id || timer.id === id));

    const elapsed = params.get("view") === "elapsed";

    useFontStyles(timers.map(timer => (elapsed ? timer.elapsed : timer).style));

    if (loading || !state) return null;

    return (
        <main className="timers-overlay">
            {timers.map(timer => (
                <OverlayTimer
                    key={timer.id}
                    timer={timer}
                    run={state.runs.get(timer.id)}
                    offset={state.offset}
                    since={state.since}
                    elapsed={elapsed}
                    custom={getTimerCode(current, elapsed ? "elapsed" : timer.kind, elapsed ? timer.elapsed : timer)}
                />
            ))}
        </main>
    );
}
