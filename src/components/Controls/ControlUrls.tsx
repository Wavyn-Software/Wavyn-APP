// src/components/Controls/ControlUrls.tsx

import { Minus, Plus } from "lucide-react";
import { useState } from "react";

import { t } from "@wavyn/core/i18n";
import CopyButton from "@wavyn/core/components/ui/CopyButton";
import Select from "@wavyn/core/components/ui/Select";
import TimeInput from "@wavyn/core/components/ui/TimeInput";
import { writeTime } from "@wavyn/core/lib/time";

import { AppConfig } from "@/config/app";
import { type Control, getControlPath } from "@/lib/controls";
import { MAX_SECONDS } from "@/lib/timers";

type Names = Record<string, () => string>;

const TIMER_ACTIONS: Names = {
    toggle: () => t("app.timers.startOrPause"),
    start: () => t("app.timers.start"),
    pause: () => t("app.timers.pause"),
    reset: () => t("app.timers.reset"),
    next: () => t("app.timers.nextSection")
};
const ALERT_ACTIONS: Names = {
    toggle: () => t("app.controlsPage.pauseOrResume"),
    on: () => t("app.controlsPage.resume"),
    off: () => t("app.timers.pause")
};
const VISIBLE_ACTIONS: Names = {
    toggle: () => t("app.controlsPage.showOrHide"),
    on: () => t("app.controlsPage.show"),
    off: () => t("app.controlsPage.hide")
};
const SWITCH_ACTIONS: Names = {
    toggle: () => t("app.controlsPage.turnOnOrOff"),
    on: () => t("app.controlsPage.turnOn"),
    off: () => t("app.controlsPage.turnOff")
};

function getActionName(control: Control, action: string) {
    if (control.kind === "button") return control.name;
    if (control.kind === "timer") return TIMER_ACTIONS[action]?.();
    if (control.id === "alerts") return ALERT_ACTIONS[action]?.();

    return (control.id === "tts" ? SWITCH_ACTIONS : VISIBLE_ACTIONS)[action]?.();
}

function Url({ name, path }: Readonly<{ name: string; path: string }>) {
    return (
        <li>
            <span>{name}</span>

            <code>{path}</code>

            <CopyButton
                value={`${AppConfig.web}${path}`}
                label={name}
            />
        </li>
    );
}

/** La dirección que añade o quita el tiempo que se elija. */
function TimeUrl({ control }: Readonly<{ control: Control }>) {
    const [action, setAction] = useState<"add" | "subtract">("add");
    const [seconds, setSeconds] = useState<number | null>(300);

    const path = `${getControlPath(control, action)}?time=${seconds ? writeTime(seconds) : ""}`;

    return (
        <li>
            <div className="control-urls__time">
                <Select
                    size="sm"
                    label={t("app.timers.timeUrl")}
                    value={action}
                    options={[
                        { value: "add", label: t("app.timers.addTime"), icon: Plus },
                        { value: "subtract", label: t("app.timers.subtractTime"), icon: Minus }
                    ]}
                    onChange={setAction}
                />

                <TimeInput
                    live
                    value={seconds}
                    min={1}
                    max={MAX_SECONDS}
                    onChange={setSeconds}
                />
            </div>

            <code>{path}</code>

            {seconds && (
                <CopyButton
                    value={`${AppConfig.web}${path}`}
                    label={t("app.timers.timeUrl")}
                />
            )}
        </li>
    );
}

/** Las direcciones de un control, una por acción, para copiarlas. */
export default function ControlUrls({ control, title }: Readonly<{ control: Control; title?: string }>) {
    return (
        <>
            {title && <h3 className="control-urls__title">{title}</h3>}

            <ul className="control-urls">
                {control.actions.map(action => {
                    const name = getActionName(control, action);

                    return (
                        name && (
                            <Url
                                key={action}
                                name={name}
                                path={getControlPath(control, action)}
                            />
                        )
                    );
                })}

                {control.actions.includes("add") && <TimeUrl control={control} />}
            </ul>
        </>
    );
}
