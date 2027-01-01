// src/components/Timers/TimerSettings.tsx

import { Plus, TriangleAlert, X } from "lucide-react";
import { type KeyboardEvent, useId, useState } from "react";

import { t } from "@wavyn/core/i18n";
import { PanelField, SwitchField, TextField, TimeField } from "@wavyn/core/components/Panel/Fields";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import CopyButton from "@wavyn/core/components/ui/CopyButton";
import Select from "@wavyn/core/components/ui/Select";
import TimeInput from "@wavyn/core/components/ui/TimeInput";
import useTooltip from "@wavyn/core/hooks/useTooltip";
import { showTime, writeTime } from "@wavyn/core/lib/time";
import { Platform } from "@wavyn/core/shared/Platform";

import CustomCodeLink from "@/components/CustomOverlay/CustomCodeLink";
import FontStyleField from "@/components/Panel/FontStyleField";
import { getTimerUrl } from "@/components/Timers/TimerCard";

import { AppConfig } from "@/config/app";
import useChannelRewards from "@/hooks/useChannelRewards";
import { useNow } from "@/hooks/useTimers";

import {
    cleanSlug,
    getDefaultSlug,
    getTimerDefaults,
    getTimerKindName,
    isSlugTaken,
    MAX_TIMER_STEPS,
    TIMER_FORMATS,
    TIMER_KINDS,
    type Timer,
    type TimerEvents,
    type TimerFormat,
    type TimerReward
} from "@/shared/models/TimersSettings";

import { canRun, CLOCK_VARIABLES, countsDown, formatClock, MAX_SECONDS } from "@/lib/timers";

const DATE_VARIABLES = ["{Ds}", "{d}", "{dd}", "{mm}", "{mmm}", "{aa}", "{aaaa}"];

interface Props {
    timer: Timer;
    onChange: (values: Partial<Timer>) => void;
}

/** Su nombre en las direcciones: se guarda al salir del campo, para no cambiarlas con cada letra. Vacío, el de por defecto. */
function SlugField({ timer, others, onChange }: Readonly<Props & { others: Timer[] }>) {
    const [draft, setDraft] = useState<string | null>(null);

    const fallback = getDefaultSlug(timer.kind, others);
    const slug = cleanSlug(draft ?? timer.slug) || fallback;
    const taken = draft !== null && isSlugTaken(slug, others);

    function save() {
        if (taken) return;
        if (slug !== timer.slug) onChange({ slug });
        setDraft(null);
    }

    return (
        <PanelField
            label={t("app.timers.slug")}
            description={t("app.timers.slugText")}
            className="panel-field--text"
            footer={
                taken && (
                    <small
                        className="field-error"
                        role="alert"
                    >
                        <TriangleAlert size={13} />
                        {t("app.timers.slugTaken", { slug })}
                    </small>
                )
            }
        >
            <input
                className="panel-input panel-text"
                type="text"
                aria-label={t("app.timers.slug")}
                aria-invalid={taken}
                value={draft ?? timer.slug}
                placeholder={fallback}
                maxLength={40}
                spellCheck={false}
                onChange={event => setDraft(event.target.value)}
                onBlur={save}
                onKeyDown={(event: KeyboardEvent) => event.key === "Enter" && save()}
            />
        </PanelField>
    );
}

/** Los tiempos de los botones del panel. */
function StepsField({ timer, onChange }: Readonly<Props>) {
    const [seconds, setSeconds] = useState<number | null>(null);

    const defaults = getTimerDefaults(timer.kind).steps;
    const isNew = seconds !== null && !timer.steps.includes(seconds);

    function add() {
        if (!isNew) return;

        onChange({ steps: [...timer.steps, seconds].sort((a, b) => a - b) });
        setSeconds(null);
    }

    return (
        <PanelField
            label={t("app.timers.steps")}
            description={t("app.timers.stepsText", { count: MAX_TIMER_STEPS })}
            reset={{
                value: timer.steps.join(),
                defaultValue: defaults.join(),
                onReset: () => onChange({ steps: defaults })
            }}
        >
            <div className="timer-steps">
                {timer.steps.map(step => (
                    <button
                        key={step}
                        type="button"
                        className="panel-button"
                        aria-label={t("app.timers.removeStep", { time: showTime(step) })}
                        title={t("app.timers.removeStep", { time: showTime(step) })}
                        onClick={() => onChange({ steps: timer.steps.filter(item => item !== step) })}
                    >
                        {showTime(step)}
                        <X size={12} />
                    </button>
                ))}

                {timer.steps.length < MAX_TIMER_STEPS && (
                    <div className="timer-steps__add">
                        <TimeInput
                            live
                            value={seconds}
                            min={1}
                            max={MAX_SECONDS}
                            onChange={setSeconds}
                            onEnter={add}
                        />

                        <button
                            type="button"
                            className="panel-button"
                            disabled={!isNew}
                            onClick={add}
                        >
                            <Plus size={14} />
                            {t("app.timers.addStep")}
                        </button>
                    </div>
                )}
            </div>
        </PanelField>
    );
}

/** La dirección que añade o quita el tiempo que se elija. */
function TimeUrl({ slug }: Readonly<{ slug: string }>) {
    const [action, setAction] = useState<"add" | "subtract">("add");
    const [seconds, setSeconds] = useState<number | null>(300);

    const path = `/api/timers/${slug}/${action}?time=${seconds ? writeTime(seconds) : ""}`;

    return (
        <li>
            <div className="timer-urls__time">
                <Select
                    size="sm"
                    label={t("app.timers.timeUrl")}
                    value={action}
                    options={[
                        { value: "add", label: t("app.timers.addTime") },
                        { value: "subtract", label: t("app.timers.subtractTime") }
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

                <small className="panel-field__description">{t("time.example")}</small>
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

/** Los segundos de cada recompensa de puntos de un canal. */
function RewardTimes({
    platform,
    rewards,
    onChange
}: Readonly<{ platform: Platform; rewards: TimerReward[]; onChange: (rewards: TimerReward[]) => void }>) {
    const channel = useChannelRewards(platform, true);

    function update(id: string, seconds: number) {
        const others = rewards.filter(reward => reward.platform !== platform || reward.id !== id);

        onChange(seconds > 0 ? [...others, { platform, id, seconds }] : others);
    }

    return (
        <PanelSection title={t("app.timers.rewards", { platform: platform === Platform.Kick ? "Kick" : "Twitch" })}>
            {channel.rewards.length > 0 ? (
                <div className="panel-grid panel-grid--2">
                    {channel.rewards.map(reward => (
                        <TimeField
                            key={reward.id}
                            label={reward.title}
                            value={rewards.find(item => item.platform === platform && item.id === reward.id)?.seconds ?? 0}
                            defaultValue={0}
                            min={0}
                            description={null}
                            onChange={seconds => update(reward.id, seconds)}
                        />
                    ))}
                </div>
            ) : (
                !channel.loading && (
                    <p className="panel-field__description">
                        {channel.error ?? channel.unavailable ?? t("app.timers.noRewards")}
                    </p>
                )
            )}
        </PanelSection>
    );
}

function EventTimes({ timer, onChange }: Readonly<Props>) {
    const defaults = getTimerDefaults(timer.kind);
    const change = (values: Partial<TimerEvents>) => onChange({ events: { ...timer.events, ...values } });

    const events: [key: Exclude<keyof TimerEvents, "rewards">, label: string][] = [
        ["subscribe", t("app.timers.subscribe")],
        ["subscribePrime", t("app.timers.subscribePrime")],
        ["subscribeTier2", t("app.timers.subscribeTier2")],
        ["subscribeTier3", t("app.timers.subscribeTier3")],
        ["subscribeGifted", t("app.timers.subscribeGifted")],
        ["tip", t("app.timers.tip")],
        ["bits", t("app.timers.bits")],
        ["kicks", t("app.timers.kicks")],
        ["follow", t("app.timers.follow")],
        ["raid", t("app.timers.raid")]
    ];

    return (
        <>
            <PanelSection
                title={t("app.timers.extension")}
                description={t("app.timers.extensionText")}
            >
                <div className="panel-grid panel-grid--2">
                    {events.map(([key, label]) => (
                        <TimeField
                            key={key}
                            label={label}
                            value={timer.events[key]}
                            defaultValue={defaults.events[key]}
                            min={0}
                            description={null}
                            onChange={seconds => change({ [key]: seconds })}
                        />
                    ))}
                </div>

                <TimeField
                    label={t("app.timers.maxLength")}
                    description={t("app.timers.maxLengthText")}
                    value={timer.maxSeconds}
                    defaultValue={defaults.maxSeconds}
                    onChange={maxSeconds => onChange({ maxSeconds })}
                />

                <SwitchField
                    label={t("app.timers.addWhilePaused")}
                    value={timer.addWhilePaused}
                    onChange={addWhilePaused => onChange({ addWhilePaused })}
                />

                <SwitchField
                    label={t("app.timers.addWhileIdle")}
                    value={timer.addWhileIdle}
                    onChange={addWhileIdle => onChange({ addWhileIdle })}
                />
            </PanelSection>

            {[Platform.Twitch, Platform.Kick].map(platform => (
                <RewardTimes
                    key={platform}
                    platform={platform}
                    rewards={timer.events.rewards}
                    onChange={rewards => change({ rewards })}
                />
            ))}
        </>
    );
}

/** Las variables del formato de la hora, con lo que sale ahora en cada una. */
function ClockFormat({ timer, onChange }: Readonly<Props>) {
    const tooltip = useTooltip();
    const now = useNow(0, 1000);

    return (
        <>
            <TextField
                label={t("app.timers.format")}
                value={timer.clockFormat}
                defaultValue={getTimerDefaults(timer.kind).clockFormat}
                onChange={clockFormat => onChange({ clockFormat })}
            />

            <div className="panel-chips">
                {[...CLOCK_VARIABLES, ...DATE_VARIABLES].map(variable => (
                    <code
                        key={variable}
                        tabIndex={0}
                        {...tooltip.anchor(`${variable} → ${formatClock(now, variable, timer.timeZone)}`)}
                    >
                        {variable}
                    </code>
                ))}
            </div>

            {tooltip.portal}
        </>
    );
}

export default function TimerSettings({ timer, others, onChange }: Readonly<Props & { others: Timer[] }>) {
    const zones = useId();
    const defaults = getTimerDefaults(timer.kind);
    const control = `${AppConfig.web}/api/timers/${timer.slug}`;

    const formats: Record<TimerFormat, string> = {
        auto: t("app.timers.formatAuto"),
        days: t("app.timers.formatDays"),
        hours: t("app.timers.formatHours"),
        minutes: t("app.timers.formatMinutes"),
        seconds: t("app.timers.formatSeconds")
    };

    const urls = [...(canRun(timer.kind) ? [[t("app.timers.startOrPause"), "toggle"]] : []), [t("app.timers.reset"), "reset"]];

    return (
        <>
            <PanelSection
                title={t("app.timers.general")}
                actions={<CustomCodeLink overlay={`timers?id=${timer.id}`} />}
            >
                <div className="panel-row">
                    <TextField
                        label={t("app.timers.name")}
                        value={timer.name}
                        onChange={name => onChange({ name })}
                    />

                    <PanelField
                        label={t("app.timers.kind")}
                        className="panel-field--select"
                    >
                        <Select
                            value={timer.kind}
                            options={TIMER_KINDS.map(kind => ({ value: kind, label: getTimerKindName(kind) }))}
                            onChange={kind => onChange({ kind })}
                        />
                    </PanelField>
                </div>

                <SlugField
                    timer={timer}
                    others={others}
                    onChange={onChange}
                />

                {countsDown(timer.kind) && (
                    <TimeField
                        label={timer.kind === "extensible" ? t("app.timers.startingLength") : t("app.timers.length")}
                        value={timer.seconds}
                        defaultValue={defaults.seconds}
                        onChange={seconds => onChange({ seconds })}
                    />
                )}

                {timer.kind === "until" && (
                    <>
                        <div className="panel-row">
                            <TextField
                                label={t("app.event.date")}
                                type="date"
                                value={timer.date}
                                defaultValue={defaults.date}
                                onChange={date => onChange({ date })}
                            />

                            <TextField
                                label={t("app.event.time")}
                                type="time"
                                value={timer.time}
                                defaultValue={defaults.time}
                                onChange={time => onChange({ time })}
                            />
                        </div>

                        <p className="panel-field__description">{t("app.timers.dateText")}</p>
                    </>
                )}

                {(timer.kind === "until" || timer.kind === "clock") && (
                    <PanelField
                        label={t("app.timers.timeZone")}
                        description={t("app.timers.timeZoneText")}
                        className="panel-field--text"
                        reset={{
                            value: timer.timeZone,
                            defaultValue: defaults.timeZone,
                            onReset: () => onChange({ timeZone: defaults.timeZone })
                        }}
                    >
                        <input
                            className="panel-input panel-text"
                            type="text"
                            list={zones}
                            value={timer.timeZone}
                            placeholder={Intl.DateTimeFormat().resolvedOptions().timeZone}
                            spellCheck={false}
                            onChange={event => onChange({ timeZone: event.target.value })}
                        />

                        <datalist id={zones}>
                            {Intl.supportedValuesOf("timeZone").map(zone => (
                                <option
                                    key={zone}
                                    value={zone}
                                />
                            ))}
                        </datalist>
                    </PanelField>
                )}

                {timer.kind !== "clock" && (
                    <StepsField
                        timer={timer}
                        onChange={onChange}
                    />
                )}
            </PanelSection>

            {timer.kind === "extensible" && (
                <EventTimes
                    timer={timer}
                    onChange={onChange}
                />
            )}

            <FontStyleField
                title={t("app.timers.textStyle")}
                value={timer.style}
                defaultValue={defaults.style}
                onChange={values => onChange({ style: { ...timer.style, ...values } })}
                colorKey="color"
                showAlign
            >
                {timer.kind === "clock" ? (
                    <ClockFormat
                        timer={timer}
                        onChange={onChange}
                    />
                ) : (
                    <>
                        <div className="panel-row">
                            <PanelField
                                label={t("app.timers.format")}
                                className="panel-field--select"
                            >
                                <Select
                                    value={timer.format}
                                    options={TIMER_FORMATS.map(format => ({ value: format, label: formats[format] }))}
                                    onChange={format => onChange({ format })}
                                />
                            </PanelField>

                            <PanelField
                                label={t("app.timers.decimals")}
                                className="panel-field--select"
                            >
                                <Select<Timer["decimals"]>
                                    value={timer.decimals}
                                    options={[
                                        { value: 0, label: t("app.timers.noDecimals") },
                                        { value: 1, label: t("app.timers.tenths") },
                                        { value: 3, label: t("app.timers.thousandths") }
                                    ]}
                                    onChange={decimals => onChange({ decimals })}
                                />
                            </PanelField>
                        </div>

                        {timer.kind !== "stopwatch" && (
                            <TextField
                                label={t("app.event.textWhenItEnds")}
                                placeholder={t("app.timers.finishedTextHelp")}
                                value={timer.finishedText}
                                defaultValue={defaults.finishedText}
                                onChange={finishedText => onChange({ finishedText })}
                            />
                        )}

                        <SwitchField
                            label={t("app.timers.showAdded")}
                            value={timer.showAdded}
                            onChange={showAdded => onChange({ showAdded })}
                        />
                    </>
                )}
            </FontStyleField>

            {timer.kind !== "clock" && (
                <PanelSection
                    title={t("app.timers.control")}
                    description={t("app.timers.controlText")}
                >
                    <ul className="timer-urls">
                        {urls.map(([label, action]) => (
                            <li key={action}>
                                <span>{label}</span>
                                <code>{`/api/timers/${timer.slug}/${action}`}</code>

                                <CopyButton
                                    value={`${control}/${action}`}
                                    label={label}
                                />
                            </li>
                        ))}

                        <TimeUrl slug={timer.slug} />

                        {timer.kind === "extensible" && (
                            <li>
                                <span>{t("app.timers.copyElapsedUrl")}</span>
                                <code>{`/timers?id=${timer.slug}&view=elapsed`}</code>

                                <CopyButton
                                    value={`${getTimerUrl(timer)}&view=elapsed`}
                                    label={t("app.timers.copyElapsedUrl")}
                                />
                            </li>
                        )}
                    </ul>
                </PanelSection>
            )}
        </>
    );
}
