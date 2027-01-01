// src/components/Timers/TimerSettings.tsx

import { ChartNoAxesColumnIncreasing, Minus, Plus, Repeat, TriangleAlert, X } from "lucide-react";
import { type KeyboardEvent, useMemo, useRef, useState } from "react";

import { t } from "@wavyn/core/i18n";
import { PanelField, SwitchField, TextField, TimeField } from "@wavyn/core/components/Panel/Fields";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import VariableChips from "@wavyn/core/components/Panel/VariableChips";
import CopyButton from "@wavyn/core/components/ui/CopyButton";
import NumberInput from "@wavyn/core/components/ui/NumberInput";
import Select from "@wavyn/core/components/ui/Select";
import TimeInput from "@wavyn/core/components/ui/TimeInput";
import { showTime, writeTime } from "@wavyn/core/lib/time";
import { Platform } from "@wavyn/core/shared/Platform";

import CustomCodeLink from "@/components/CustomOverlay/CustomCodeLink";
import FontStyleField from "@/components/Panel/FontStyleField";
import PomodoroSettings from "@/components/Timers/PomodoroSettings";
import SoundField, { useSounds } from "@/components/Timers/SoundField";

import { AppConfig } from "@/config/app";
import useChannelRewards from "@/hooks/useChannelRewards";
import { useNow } from "@/hooks/useTimers";

import {
    cleanSlug,
    getDefaultSections,
    getDefaultSlug,
    getTimerCustom,
    getTimerDefaults,
    getTimerKindName,
    isSlugTaken,
    MAX_TIMER_AMOUNT_RULES,
    MAX_TIMER_STEPS,
    sortAmountRules,
    STANDARD_DESIGN,
    TIMER_KINDS,
    type Timer,
    type TimerAmount,
    type TimerAmountMode,
    type TimerAmountRule,
    type TimerDesignType,
    type TimerEvents,
    type TimerReward,
    type TimersSettings,
    type TimerView
} from "@/shared/models/TimersSettings";

import { getDesignName, getDesigns } from "@/shared/models/customDesigns";

import { canRun, CLOCK_VARIABLES, countsDown, DURATION_VARIABLES, formatClock, MAX_SECONDS } from "@/lib/timers";
import { DESIGN_ICONS, TIMER_ICONS } from "@/lib/selectIcons";
import { getTimeZoneOptions } from "@/lib/timeZones";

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
            className="timer-row__steps"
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

/** El tiempo que añaden los bits o los KICKs, por cada cantidad o por rangos. */
function AmountTimes({
    title,
    unit,
    value,
    defaultValue,
    onChange
}: Readonly<{
    title: string;
    unit: string;
    value: TimerAmount;
    defaultValue: TimerAmount;
    onChange: (value: TimerAmount) => void;
}>) {
    const { mode } = value;
    const rules = value[mode];

    const columns = [
        `${t("app.timers.amountFrom")} (${unit})`,
        ...(mode === "each" ? [`${t("app.timers.amountForEach")} (${unit})`] : []),
        t("app.timers.amountAdds")
    ];

    const save = (next: TimerAmountRule[]) => onChange({ ...value, [mode]: next });
    const update = (index: number, values: Partial<TimerAmountRule>) =>
        save(rules.map((rule, item) => (item === index ? { ...rule, ...values } : rule)));

    function add() {
        const sorted = sortAmountRules(rules);
        const last = sorted.at(-1) ?? { from: 0, each: 100, seconds: 60 };

        save([...sorted, { ...last, from: last.from + 1 }]);
    }

    /** Al salir de la lista y no al escribir, para que las filas no cambien de sitio con cada cifra. */
    function sort() {
        const sorted = sortAmountRules(rules);

        if (JSON.stringify(sorted) !== JSON.stringify(rules)) save(sorted);
    }

    return (
        <PanelSection title={title}>
            <PanelField
                label={t("app.timers.amountMode")}
                description={mode === "each" ? t("app.timers.amountEachText") : t("app.timers.amountRangeText")}
                className="panel-field--select"
                reset={{
                    value: JSON.stringify(value),
                    defaultValue: JSON.stringify(defaultValue),
                    onReset: () => onChange(defaultValue)
                }}
            >
                <Select<TimerAmountMode>
                    value={mode}
                    options={[
                        { value: "each", label: t("app.timers.amountEach"), icon: Repeat },
                        { value: "range", label: t("app.timers.amountRange"), icon: ChartNoAxesColumnIncreasing }
                    ]}
                    onChange={next => onChange({ ...value, mode: next })}
                />
            </PanelField>

            <div
                className="timer-amounts"
                onBlur={event => !event.currentTarget.contains(event.relatedTarget) && sort()}
            >
                <table className="timer-amounts__table">
                    <thead>
                        <tr>
                            {columns.map(column => (
                                <th
                                    key={column}
                                    scope="col"
                                >
                                    {column}
                                </th>
                            ))}
                            <td />
                        </tr>
                    </thead>

                    <tbody>
                        {rules.map((rule, index) => (
                            // Sin id: la posición es lo único fijo mientras se escribe
                            <tr key={index}>
                                <td>
                                    <div className="panel-input panel-number">
                                        <NumberInput
                                            value={rule.from}
                                            min={1}
                                            aria-label={columns[0]}
                                            onChange={event => update(index, { from: Number(event.target.value) })}
                                        />
                                    </div>
                                </td>

                                {mode === "each" && (
                                    <td>
                                        <div className="panel-input panel-number">
                                            <NumberInput
                                                value={rule.each}
                                                min={1}
                                                aria-label={columns[1]}
                                                onChange={event => update(index, { each: Number(event.target.value) })}
                                            />
                                        </div>
                                    </td>
                                )}

                                <td>
                                    <TimeInput
                                        value={rule.seconds}
                                        max={MAX_SECONDS}
                                        label={t("app.timers.amountAdds")}
                                        onChange={seconds => update(index, { seconds: seconds ?? 0 })}
                                    />
                                </td>

                                <td>
                                    <button
                                        type="button"
                                        className="panel-button"
                                        disabled={rules.length === 1}
                                        aria-label={t("app.timers.removeAmount", { from: rule.from, unit })}
                                        title={t("app.timers.removeAmount", { from: rule.from, unit })}
                                        onClick={() => save(rules.filter((_, item) => item !== index))}
                                    >
                                        <X size={14} />
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {rules.length < MAX_TIMER_AMOUNT_RULES && (
                    <button
                        type="button"
                        className="panel-button timer-amounts__add"
                        onClick={add}
                    >
                        <Plus size={14} />
                        {t("app.timers.addAmount")}
                    </button>
                )}
            </div>
        </PanelSection>
    );
}

function EventTimes({ timer, onChange }: Readonly<Props>) {
    const defaults = getTimerDefaults(timer.kind);
    const change = (values: Partial<TimerEvents>) => onChange({ events: { ...timer.events, ...values } });

    const events: [key: Exclude<keyof TimerEvents, "rewards" | "bits" | "kicks">, label: string][] = [
        ["subscribe", t("app.timers.subscribe")],
        ["subscribePrime", t("app.timers.subscribePrime")],
        ["subscribeTier2", t("app.timers.subscribeTier2")],
        ["subscribeTier3", t("app.timers.subscribeTier3")],
        ["subscribeGifted", t("app.timers.subscribeGifted")],
        ["tip", t("app.timers.tip")],
        ["follow", t("app.timers.follow")],
        ["raid", t("app.timers.raid")]
    ];

    return (
        <>
            <PanelSection
                title={t("app.timers.extension")}
                description={t("app.timers.extensionText")}
            >
                <div className="panel-grid panel-grid--4">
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

                <div className="timer-row">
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
                </div>
            </PanelSection>

            <div className="timer-amounts-pair">
                <AmountTimes
                    title="Bits"
                    unit="bits"
                    value={timer.events.bits}
                    defaultValue={defaults.events.bits}
                    onChange={bits => change({ bits })}
                />

                <AmountTimes
                    title="KICKs"
                    unit="KICKs"
                    value={timer.events.kicks}
                    defaultValue={defaults.events.kicks}
                    onChange={kicks => change({ kicks })}
                />
            </div>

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
    const inputRef = useRef<HTMLInputElement>(null);
    const now = useNow(0, 1000);

    const change = (clockFormat: string) => onChange({ clockFormat });

    /** Lo que sale ahora: la hora, de 12 o de 24 horas según el formato. */
    function describe(variable: string) {
        if (variable === "{am}") return t("app.timers.twelveHours", { time: formatClock(now, variable, timer.timeZone) });

        const twelve = timer.clockFormat.includes("{am}") && (variable === "{hh}" || variable === "{h}");
        const text = formatClock(now, twelve ? `${variable} {am}` : variable, timer.timeZone);

        return twelve ? text.split(" ")[0] : text;
    }

    return (
        <>
            <TextField
                label={t("app.timers.format")}
                value={timer.clockFormat}
                defaultValue={getTimerDefaults(timer.kind).clockFormat}
                inputRef={inputRef}
                onChange={change}
            />

            <VariableChips
                variables={[...CLOCK_VARIABLES, ...DATE_VARIABLES]}
                describe={describe}
                inputRef={inputRef}
                onChange={change}
            />
        </>
    );
}

/** El formato de un tiempo, con sus variables. */
function DurationFormat({
    value,
    defaultValue,
    onChange
}: Readonly<{ value: string; defaultValue: string; onChange: (format: string) => void }>) {
    const inputRef = useRef<HTMLInputElement>(null);

    const two = (unit: string) => t("app.timers.withTwoDigits", { unit });
    const names: Record<string, string> = {
        "{d}": t("app.timers.days"),
        "{hh}": two(t("app.timers.hours")),
        "{h}": t("app.timers.hours"),
        "{min}": two(t("app.timers.minutes")),
        "{m}": t("app.timers.minutes"),
        "{seg}": two(t("app.timers.seconds")),
        "{s}": t("app.timers.seconds"),
        "{dec}": t("app.timers.tenths"),
        "{mil}": t("app.timers.thousandths")
    };

    return (
        <>
            <TextField
                label={t("app.timers.format")}
                description={t("app.timers.formatText")}
                value={value}
                defaultValue={defaultValue}
                inputRef={inputRef}
                onChange={onChange}
            />

            <VariableChips
                variables={DURATION_VARIABLES}
                describe={variable => names[variable]}
                inputRef={inputRef}
                onChange={onChange}
            />
        </>
    );
}

/** Uno de los diseños de su tipo, si se ha guardado alguno: se crean en /custom/timers. */
function DesignField({
    type,
    value,
    settings,
    onChange
}: Readonly<{ type: TimerDesignType; value: string; settings: TimersSettings; onChange: (design: string) => void }>) {
    const custom = getTimerCustom(settings, type);
    if (!settings.custom[type]) return null;

    const { designs, current } = getDesigns(custom);
    const standard = t("app.customDesigns.standard");

    return (
        <PanelField
            label={t("app.timers.design")}
            className="panel-field--select"
        >
            <Select
                label={t("app.timers.design")}
                value={value === STANDARD_DESIGN || designs.some(({ id }) => id === value) ? value : ""}
                options={[
                    {
                        value: "",
                        label: t("app.timers.designOfType", {
                            name: custom.isCustom ? getDesignName(current, designs) : standard
                        }),
                        icon: custom.isCustom ? DESIGN_ICONS.custom : DESIGN_ICONS.standard
                    },
                    { value: STANDARD_DESIGN, label: standard, icon: DESIGN_ICONS.standard },
                    ...designs.map(design => ({
                        value: design.id,
                        label: getDesignName(design, designs),
                        icon: DESIGN_ICONS.custom
                    }))
                ]}
                onChange={onChange}
            />
        </PanelField>
    );
}

interface SettingsProps extends Props {
    others: Timer[];
    settings: TimersSettings;
}

export default function TimerSettings({ timer, others, settings, onChange }: Readonly<SettingsProps>) {
    const zones = useMemo(() => getTimeZoneOptions(timer.timeZone), [timer.timeZone]);
    const defaults = getTimerDefaults(timer.kind);
    const control = `${AppConfig.web}/api/timers/${timer.slug}`;

    const extensible = timer.kind === "extensible";
    const pomodoro = timer.kind === "pomodoro";

    const sounds = useSounds();

    const changeElapsed = (values: Partial<TimerView>) => onChange({ elapsed: { ...timer.elapsed, ...values } });

    const timeZone = (
        <PanelField
            label={t("app.timers.timeZone")}
            reset={{
                value: timer.timeZone,
                defaultValue: defaults.timeZone,
                onReset: () => onChange({ timeZone: defaults.timeZone })
            }}
        >
            <Select
                label={t("app.timers.timeZone")}
                value={timer.timeZone}
                options={zones}
                searchable
                onChange={timeZone => onChange({ timeZone })}
            />
        </PanelField>
    );

    const urls = [
        ...(canRun(timer.kind) ? [[t("app.timers.startOrPause"), "toggle"]] : []),
        [t("app.timers.reset"), "reset"],
        ...(pomodoro ? [[t("app.timers.nextSection"), "next"]] : [])
    ];

    return (
        <>
            <PanelSection
                title={t("app.timers.general")}
                actions={!extensible && <CustomCodeLink overlay={`timers?type=${timer.kind}`} />}
            >
                <div className="timer-row">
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
                            options={TIMER_KINDS.map(kind => ({
                                value: kind,
                                label: getTimerKindName(kind),
                                icon: TIMER_ICONS[kind]
                            }))}
                            onChange={kind =>
                                onChange({
                                    kind,
                                    design: "",
                                    ...(kind === "pomodoro" && timer.sections.length === 0 && { sections: getDefaultSections() })
                                })
                            }
                        />
                    </PanelField>

                    {timer.kind === "countdown" && (
                        <TimeField
                            label={t("app.timers.length")}
                            description={null}
                            value={timer.seconds}
                            defaultValue={defaults.seconds}
                            onChange={seconds => onChange({ seconds })}
                        />
                    )}

                    {timer.kind === "clock" && timeZone}
                </div>

                {extensible && (
                    <div className="timer-row">
                        <TimeField
                            label={t("app.timers.startingLength")}
                            value={timer.seconds}
                            defaultValue={defaults.seconds}
                            onChange={seconds => onChange({ seconds })}
                        />

                        <TimeField
                            label={t("app.timers.maxLength")}
                            description={t("app.timers.maxLengthText")}
                            value={timer.maxSeconds}
                            defaultValue={defaults.maxSeconds}
                            onChange={maxSeconds => onChange({ maxSeconds })}
                        />
                    </div>
                )}

                {timer.kind === "until" && (
                    <div className="timer-row">
                        <TextField
                            label={t("app.event.date")}
                            description={t("app.timers.dateText")}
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

                        {timeZone}
                    </div>
                )}

                <div className="timer-row">
                    <SlugField
                        timer={timer}
                        others={others}
                        onChange={onChange}
                    />

                    {timer.kind !== "clock" && (
                        <StepsField
                            timer={timer}
                            onChange={onChange}
                        />
                    )}
                </div>
            </PanelSection>

            {pomodoro && (
                <PomodoroSettings
                    timer={timer}
                    sounds={sounds}
                    onChange={onChange}
                />
            )}

            {((countsDown(timer.kind) && !pomodoro) || timer.kind === "until") && (
                <PanelSection
                    title={t("app.timers.sound")}
                    description={t("app.timers.soundText")}
                >
                    <div className="timer-row">
                        <SwitchField
                            label={t("app.timers.soundOn")}
                            value={timer.playSound}
                            onChange={playSound => onChange({ playSound })}
                        />

                        {timer.playSound && (
                            <SoundField
                                label={t("app.timers.sound")}
                                value={timer}
                                sounds={sounds}
                                onChange={onChange}
                            />
                        )}
                    </div>
                </PanelSection>
            )}

            {timer.kind === "extensible" && (
                <EventTimes
                    timer={timer}
                    onChange={onChange}
                />
            )}

            <FontStyleField
                title={extensible ? t("app.timers.remainingTime") : t("app.timers.textStyle")}
                actions={extensible && <CustomCodeLink overlay="timers?type=extensible" />}
                value={timer.style}
                defaultValue={defaults.style}
                onChange={values => onChange({ style: { ...timer.style, ...values } })}
                colorKey="color"
                showAlign
            >
                <DesignField
                    type={timer.kind}
                    value={timer.design}
                    settings={settings}
                    onChange={design => onChange({ design })}
                />

                {timer.kind === "clock" ? (
                    <ClockFormat
                        timer={timer}
                        onChange={onChange}
                    />
                ) : (
                    <>
                        <DurationFormat
                            value={timer.format}
                            defaultValue={defaults.format}
                            onChange={format => onChange({ format })}
                        />

                        <div className="timer-row">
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
                        </div>
                    </>
                )}

                {pomodoro && (
                    <div className="timer-row">
                        <SwitchField
                            label={t("app.timers.showSection")}
                            value={timer.showSection}
                            onChange={showSection => onChange({ showSection })}
                        />

                        <SwitchField
                            label={t("app.timers.showCycle")}
                            value={timer.showCycle}
                            onChange={showCycle => onChange({ showCycle })}
                        />
                    </div>
                )}
            </FontStyleField>

            {extensible && (
                <FontStyleField
                    title={t("app.timers.elapsedTime")}
                    actions={<CustomCodeLink overlay="timers?type=elapsed" />}
                    value={timer.elapsed.style}
                    defaultValue={defaults.elapsed.style}
                    onChange={values => changeElapsed({ style: { ...timer.elapsed.style, ...values } })}
                    colorKey="color"
                    showAlign
                >
                    <DesignField
                        type="elapsed"
                        value={timer.elapsed.design}
                        settings={settings}
                        onChange={design => changeElapsed({ design })}
                    />

                    <DurationFormat
                        value={timer.elapsed.format}
                        defaultValue={defaults.elapsed.format}
                        onChange={format => changeElapsed({ format })}
                    />
                </FontStyleField>
            )}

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
                    </ul>
                </PanelSection>
            )}
        </>
    );
}
