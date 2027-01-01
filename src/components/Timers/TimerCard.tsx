// src/components/Timers/TimerCard.tsx

import { Minus, Pause, Play, Plus, RotateCcw, Settings2, SkipForward, Trash2 } from "lucide-react";
import { type ReactNode, useState } from "react";

import { t } from "@wavyn/core/i18n";
import { VisibilitySwitch } from "@wavyn/core/components/Panel/Fields";
import ConfirmButton from "@wavyn/core/components/ui/ConfirmButton";
import CopyButton from "@wavyn/core/components/ui/CopyButton";
import StableLabel from "@wavyn/core/components/ui/StableLabel";
import TimeInput from "@wavyn/core/components/ui/TimeInput";
import { apiRequest } from "@wavyn/core/lib/api";
import { showTime } from "@wavyn/core/lib/time";
import { useToast } from "@wavyn/core/toast/ToastContext";

import { AppConfig } from "@/config/app";
import { useNow } from "@/hooks/useTimers";

import { getTimerKindName, type Timer } from "@/shared/models/TimersSettings";
import type { TimerRun, TimerStatus } from "@/shared/models/TimersState";

import { TIMER_ICONS } from "@/lib/selectIcons";
import {
    canRun,
    formatAdded,
    formatDuration,
    getSection,
    getTick,
    getTimerStatus,
    getTimerText,
    getTimerTime,
    isAtLimit,
    MAX_SECONDS
} from "@/lib/timers";

export const getTimerUrl = (timer: Timer) => `${AppConfig.web}/timers?id=${timer.slug}`;

/** El segundo overlay de un directo extensible: el tiempo que lleva, en lugar del que falta. */
const getElapsedUrl = (timer: Timer) => `${getTimerUrl(timer)}&view=elapsed`;

function getStatusName(status: TimerStatus) {
    return {
        idle: t("app.timers.idle"),
        running: t("app.timers.running"),
        paused: t("app.timers.paused"),
        finished: t("app.timers.finished")
    }[status];
}

/** El nombre del evento que ha añadido tiempo. */
function getEventName(event: string) {
    const names: Record<string, string> = {
        subscribe: t("app.timers.subscribe"),
        "subscribe-prime": t("app.timers.subscribePrime"),
        "subscribe-gifted": t("app.chatEventsSection.communityGifts"),
        cheer: "Bits",
        kicks: "KICKs",
        tip: t("app.alertRegistry.donation"),
        follow: t("app.timers.follow"),
        raid: t("app.timers.raid"),
        redemption: t("app.timers.redemption")
    };

    return names[event] ?? event;
}

interface Props {
    timer: Timer;
    /** Cómo va; sin él, todavía no se ha guardado. */
    run: TimerRun | undefined;
    offset: number;
    open: boolean;
    onToggle: () => void;
    onVisible: (visible: boolean) => void;
    onDelete: () => void;
    /** Sus ajustes, con la tarjeta abierta. */
    children?: ReactNode;
}

/** Por dónde va un pomodoro: la sección, el ciclo y lo que viene después. */
function SectionInfo({ timer, run, now }: Readonly<Pick<Props, "timer" | "run"> & { now: number }>) {
    const { section, next, index, cycle, cycles } = getSection(timer, run, now);
    const name = section?.name || t("app.timers.sectionNumber", { number: index + 1 });

    return (
        <p className="timer-card__added">
            <strong>{name}</strong>
            {timer.loop &&
                ` · ${cycles > 0 ? t("app.timers.cycleOf", { cycle, cycles }) : t("app.timers.cycleNumber", { cycle })}`}
            {next?.name && ` · ${t("app.timers.nextIs", { name: next.name })}`}
        </p>
    );
}

/** Su tiempo. Un directo extensible tiene dos, cada uno con su overlay: el que falta y el que lleva. */
function Value({ timer, run, offset }: Readonly<Pick<Props, "timer" | "run" | "offset">>) {
    const now = useNow(offset, getTick(timer.kind === "extensible" ? timer.format + timer.elapsed.format : timer.format));
    const text = getTimerText(timer, run, now);

    if (timer.kind !== "extensible") {
        return (
            <>
                <div className="timer-card__time">
                    <strong>{text}</strong>
                </div>

                {timer.kind === "pomodoro" && (
                    <SectionInfo
                        timer={timer}
                        run={run}
                        now={now}
                    />
                )}
            </>
        );
    }

    const { elapsed } = getTimerTime(timer, run, now);
    const overlays = [
        { name: t("app.timers.remainingTime"), text, url: getTimerUrl(timer) },
        {
            name: t("app.timers.elapsedTime"),
            text: formatDuration(elapsed, timer.elapsed.format),
            url: getElapsedUrl(timer)
        }
    ];

    return (
        <div
            className="timer-card__overlays"
            data-tutorial="obs"
        >
            {overlays.map(overlay => (
                <div
                    key={overlay.url}
                    className="timer-card__overlay"
                >
                    <small>{overlay.name}</small>

                    <div className="timer-card__time">
                        <strong>{overlay.text}</strong>
                    </div>

                    <CopyButton
                        value={overlay.url}
                        label={`${t("app.timers.copyUrl")}: ${overlay.name}`}
                    >
                        {t("app.timers.copyUrl")}
                    </CopyButton>
                </div>
            ))}
        </div>
    );
}

/** Los botones que quitan y añaden tiempo: los de los ajustes del temporizador, y el tiempo que se escriba. */
function TimeButtons({
    steps,
    disabled,
    full,
    onAdd
}: Readonly<{
    steps: number[];
    disabled: boolean;
    /** Ya no se le puede añadir más. */ full: boolean;
    onAdd: (seconds: number) => void;
}>) {
    const [seconds, setSeconds] = useState<number | null>(600);

    return (
        <div className="timer-card__times">
            {steps.length > 0 &&
                [steps.map(step => -step).reverse(), steps].map((group, index) => (
                    <div
                        key={index === 0 ? "subtract" : "add"}
                        className="timer-card__steps"
                    >
                        {group.map(step => (
                            <button
                                key={step}
                                type="button"
                                className="panel-button"
                                disabled={disabled || (full && step > 0)}
                                onClick={() => onAdd(step)}
                            >
                                {step < 0 ? "−" : "+"}
                                {showTime(Math.abs(step))}
                            </button>
                        ))}
                    </div>
                ))}

            <div className="timer-card__custom">
                <button
                    type="button"
                    className="panel-button panel-button--icon"
                    aria-label={t("app.timers.subtractTime")}
                    title={t("app.timers.subtractTime")}
                    disabled={disabled || seconds === null}
                    onClick={() => seconds && onAdd(-seconds)}
                >
                    <Minus size={14} />
                </button>

                <TimeInput
                    live
                    value={seconds}
                    min={1}
                    max={MAX_SECONDS}
                    onChange={setSeconds}
                    onEnter={() => seconds && !full && onAdd(seconds)}
                    disabled={disabled}
                />

                <button
                    type="button"
                    className="panel-button panel-button--icon"
                    aria-label={t("app.timers.addTime")}
                    title={t("app.timers.addTime")}
                    disabled={disabled || full || seconds === null}
                    onClick={() => seconds && onAdd(seconds)}
                >
                    <Plus size={14} />
                </button>
            </div>
        </div>
    );
}

/** Un temporizador del panel: su tiempo, sus botones y, abierto, sus ajustes. */
export default function TimerCard({ timer, run, offset, open, onToggle, onVisible, onDelete, children }: Readonly<Props>) {
    const { showToast } = useToast();

    const Icon = TIMER_ICONS[timer.kind];
    const runs = canRun(timer.kind);
    const now = useNow(offset, 500);
    const status = getTimerStatus(timer, run, now);
    const full = isAtLimit(timer, run);

    function act(action: string) {
        apiRequest(`/api/timers/${timer.id}/${action}`, { method: "POST" }).catch(error =>
            showToast("error", {
                title: t("app.timers.actionFailed"),
                message: error instanceof Error ? error.message : undefined
            })
        );
    }

    const startLabels: Record<TimerStatus, string> = {
        idle: t("app.timers.start"),
        running: t("app.timers.pause"),
        paused: t("app.timers.resume"),
        finished: t("app.timers.restart")
    };

    const actions = (
        <div className="timer-card__actions">
            <button
                type="button"
                className="panel-button"
                aria-expanded={open}
                onClick={onToggle}
            >
                <StableLabel
                    icon={<Settings2 size={14} />}
                    options={[t("app.timers.configure"), t("app.timers.done")]}
                    current={open ? 1 : 0}
                />
            </button>

            <ConfirmButton
                className="panel-button panel-button--icon panel-button--danger"
                title={t("app.timers.delete")}
                message={t("app.timers.deleteQuestion", { name: timer.name })}
                onConfirm={onDelete}
            >
                <Trash2 size={14} />
            </ConfirmButton>
        </div>
    );

    return (
        <article className={`timer-card ${timer.visible ? "" : "timer-card--hidden"}`}>
            <header className="timer-card__header">
                <span className="timer-card__icon">
                    <Icon size={16} />
                </span>

                <div className="timer-card__name">
                    <h3>{timer.name || getTimerKindName(timer.kind)}</h3>

                    <small>{getTimerKindName(timer.kind)}</small>
                </div>

                {runs && <span className={`timer-card__status timer-card__status--${status}`}>{getStatusName(status)}</span>}

                {timer.kind !== "extensible" && (
                    <div data-tutorial="obs">
                        <CopyButton value={getTimerUrl(timer)}>{t("app.timers.copyUrl")}</CopyButton>
                    </div>
                )}

                <VisibilitySwitch
                    visible={timer.visible}
                    onChange={onVisible}
                />
            </header>

            <div className="timer-card__main">
                <div>
                    <Value
                        timer={timer}
                        run={run}
                        offset={offset}
                    />

                    {/* Lo que se añade a mano ya se ve en el tiempo */}
                    {run?.last?.event && (
                        <p className="timer-card__added">
                            {[formatAdded(run.last.ms), run.last.user, getEventName(run.last.event)].filter(Boolean).join(" · ")}
                        </p>
                    )}

                    {full && <p className="timer-card__added">{t("app.timers.atLimit")}</p>}
                </div>

                {timer.kind === "clock" ? (
                    actions
                ) : (
                    <div className="timer-card__controls">
                        {runs && (
                            <button
                                type="button"
                                className={`panel-button ${status === "running" ? "" : "panel-button--primary"}`}
                                disabled={!run}
                                onClick={() => act("toggle")}
                            >
                                <StableLabel
                                    icon={status === "running" ? <Pause size={14} /> : <Play size={14} />}
                                    options={Object.values(startLabels)}
                                    current={Object.keys(startLabels).indexOf(status)}
                                />
                            </button>
                        )}

                        <button
                            type="button"
                            className="panel-button"
                            disabled={!run || (status === "idle" && run.added === 0)}
                            onClick={() => act("reset")}
                        >
                            <RotateCcw size={14} />
                            {t("app.timers.reset")}
                        </button>

                        {timer.kind === "pomodoro" && (
                            <button
                                type="button"
                                className="panel-button"
                                disabled={!run || status === "finished"}
                                onClick={() => act("next")}
                            >
                                <SkipForward size={14} />
                                {t("app.timers.nextSection")}
                            </button>
                        )}
                    </div>
                )}
            </div>

            {timer.kind !== "clock" && (
                <footer className="timer-card__footer">
                    <TimeButtons
                        steps={timer.steps}
                        disabled={!run}
                        full={full}
                        onAdd={seconds => act(`add?time=${seconds}s`)}
                    />
                    {actions}
                </footer>
            )}

            {open && <div className="timer-card__settings">{children}</div>}
        </article>
    );
}
