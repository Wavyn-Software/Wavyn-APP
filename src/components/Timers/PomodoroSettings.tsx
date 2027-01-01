// src/components/Timers/PomodoroSettings.tsx

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";

import { t } from "@wavyn/core/i18n";
import { PanelField, SwitchField, TextField, TimeField, UnitNumberInput } from "@wavyn/core/components/Panel/Fields";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import { showTime } from "@wavyn/core/lib/time";

import SoundField, { type useSounds } from "@/components/Timers/SoundField";

import { createTimerSection, MAX_TIMER_SECTIONS, type Timer, type TimerSection } from "@/shared/models/TimersSettings";

import { MAX_SECONDS } from "@/lib/timers";

interface Props {
    timer: Timer;
    sounds: ReturnType<typeof useSounds>;
    onChange: (values: Partial<Timer>) => void;
}

/** Las secciones de un pomodoro, cada una con su duración y su sonido, y cuántas veces se repiten. */
export default function PomodoroSettings({ timer, sounds, onChange }: Readonly<Props>) {
    const { sections } = timer;
    const cycle = sections.reduce((sum, { seconds }) => sum + seconds, 0);

    const save = (next: TimerSection[]) => onChange({ sections: next });
    const update = (id: string, values: Partial<TimerSection>) =>
        save(sections.map(section => (section.id === id ? { ...section, ...values } : section)));

    function move(index: number, offset: number) {
        const next = [...sections];
        next.splice(index + offset, 0, ...next.splice(index, 1));
        save(next);
    }

    const total = !timer.loop
        ? t("app.timers.cycleLength", { time: showTime(cycle) })
        : timer.cycles > 0
          ? t("app.timers.cyclesLength", { time: showTime(cycle), total: showTime(cycle * timer.cycles) })
          : t("app.timers.cyclesEndless", { time: showTime(cycle) });

    return (
        <>
            <PanelSection
                title={t("app.timers.sections")}
                description={t("app.timers.sectionsText")}
            >
                <ol className="timer-sections">
                    {sections.map((section, index) => {
                        const name = section.name || t("app.timers.sectionNumber", { number: index + 1 });
                        const buttons = [
                            {
                                label: t("app.timers.moveUp", { name }),
                                Icon: ArrowUp,
                                disabled: index === 0,
                                onClick: () => move(index, -1)
                            },
                            {
                                label: t("app.timers.moveDown", { name }),
                                Icon: ArrowDown,
                                disabled: index === sections.length - 1,
                                onClick: () => move(index, 1)
                            },
                            {
                                label: t("app.timers.removeSection", { name }),
                                Icon: X,
                                disabled: sections.length === 1,
                                onClick: () => save(sections.filter(({ id }) => id !== section.id))
                            }
                        ];

                        return (
                            <li
                                key={section.id}
                                className="timer-section"
                            >
                                <header className="timer-section__header">
                                    <strong>
                                        {index + 1}. {name}
                                    </strong>

                                    {buttons.map(({ label, Icon, disabled, onClick }) => (
                                        <button
                                            key={label}
                                            type="button"
                                            className="panel-button"
                                            aria-label={label}
                                            title={label}
                                            disabled={disabled}
                                            onClick={onClick}
                                        >
                                            <Icon size={14} />
                                        </button>
                                    ))}
                                </header>

                                <div className="timer-row">
                                    <TextField
                                        label={t("app.timers.name")}
                                        value={section.name}
                                        onChange={value => update(section.id, { name: value })}
                                    />

                                    <TimeField
                                        label={t("app.timers.length")}
                                        value={section.seconds}
                                        min={1}
                                        max={MAX_SECONDS}
                                        description={null}
                                        onChange={seconds => update(section.id, { seconds })}
                                    />
                                    <SoundField
                                        label={t("app.timers.sectionSound")}
                                        value={section}
                                        sounds={sounds}
                                        onChange={values => update(section.id, values)}
                                    />
                                </div>
                            </li>
                        );
                    })}
                </ol>

                {sections.length < MAX_TIMER_SECTIONS && (
                    <button
                        type="button"
                        className="panel-button"
                        onClick={() =>
                            save([
                                ...sections,
                                createTimerSection(t("app.timers.sectionNumber", { number: sections.length + 1 }), 15 * 60)
                            ])
                        }
                    >
                        <Plus size={14} />
                        {t("app.timers.addSection")}
                    </button>
                )}
            </PanelSection>

            <PanelSection
                title={t("app.timers.loopTitle")}
                description={total}
            >
                <div className="timer-row">
                    <SwitchField
                        label={t("app.timers.loop")}
                        value={timer.loop}
                        onChange={loop => onChange({ loop })}
                    />

                    {timer.loop && (
                        <PanelField
                            label={t("app.timers.cycles")}
                            description={t("app.timers.cyclesText")}
                            className="panel-field--number"
                        >
                            <UnitNumberInput
                                value={timer.cycles}
                                min={0}
                                max={999}
                                onChange={cycles => onChange({ cycles: Math.min(999, Math.max(0, Math.floor(cycles))) })}
                            />
                        </PanelField>
                    )}
                </div>
            </PanelSection>
        </>
    );
}
