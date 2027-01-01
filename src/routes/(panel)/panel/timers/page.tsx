// src/routes/(panel)/panel/timers/page.tsx

import { Timer as TimerIcon } from "lucide-react";
import { useState } from "react";

import { t } from "@wavyn/core/i18n";
import PanelSection from "@wavyn/core/components/Panel/PanelSection";
import CopyButton from "@wavyn/core/components/ui/CopyButton";

import PanelPage from "@/components/Panel/PanelPage";
import TimerCard from "@/components/Timers/TimerCard";
import { TIMER_ICONS } from "@/lib/selectIcons";
import TimerSettings from "@/components/Timers/TimerSettings";

import { AppConfig } from "@/config/app";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";
import useTimers from "@/hooks/useTimers";

import {
    createTimer,
    getTimerKindName,
    readTimersSettings,
    TIMER_KINDS,
    type Timer,
    type TimerKind
} from "@/shared/models/TimersSettings";
import { TUTORIALS } from "@/lib/tutorials";

export default function TimersPanel() {
    const { settings, loading, saving, setSettings } = useOverlaySettingsOf("timers", { broadcast: true });
    const state = useTimers();
    const [open, setOpen] = useState<string | null>(null);

    const current = readTimersSettings(settings);
    const { timers } = current;

    const texts: Record<TimerKind, string> = {
        stopwatch: t("app.timers.stopwatchText"),
        countdown: t("app.timers.countdownText"),
        until: t("app.timers.untilText"),
        clock: t("app.timers.clockText"),
        extensible: t("app.timers.extensibleText"),
        pomodoro: t("app.timers.pomodoroText")
    };

    function updateList(update: (timers: Timer[]) => Timer[]) {
        setSettings(saved => {
            const current = readTimersSettings(saved);

            return { ...current, timers: update(current.timers) };
        });
    }

    const update = (id: string, values: Partial<Timer>) =>
        updateList(list => list.map(timer => (timer.id === id ? { ...timer, ...values } : timer)));

    function add(kind: TimerKind) {
        const timer = createTimer(kind, timers);

        updateList(list => [...list, timer]);
        setOpen(timer.id);
    }

    return (
        <PanelPage
            icon={TimerIcon}
            title={t("app.overlayRegistry.timers")}
            saving={saving}
            loading={loading}
            tutorial={TUTORIALS.timers}
        >
            <PanelSection
                title={t("app.timers.yourTimers")}
                description={timers.length > 0 ? t("app.timers.yourTimersText") : t("app.timers.none")}
                tutorial="list"
                actions={
                    timers.length > 1 && <CopyButton value={`${AppConfig.web}/timers`}>{t("app.timers.copyAllUrl")}</CopyButton>
                }
            >
                {timers.length > 0 && (
                    <div className="timer-list">
                        {timers.map(timer => (
                            <TimerCard
                                key={timer.id}
                                timer={timer}
                                run={state?.runs.get(timer.id)}
                                offset={state?.offset ?? 0}
                                open={open === timer.id}
                                onToggle={() => setOpen(current => (current === timer.id ? null : timer.id))}
                                onVisible={visible => update(timer.id, { visible })}
                                onDelete={() => updateList(list => list.filter(item => item.id !== timer.id))}
                            >
                                <TimerSettings
                                    timer={timer}
                                    others={timers.filter(item => item.id !== timer.id)}
                                    settings={current}
                                    onChange={values => update(timer.id, values)}
                                />
                            </TimerCard>
                        ))}
                    </div>
                )}
            </PanelSection>

            <PanelSection
                title={t("app.timers.add")}
                tutorial="add"
            >
                <div className="timer-kinds">
                    {TIMER_KINDS.map(kind => {
                        const Icon = TIMER_ICONS[kind];

                        return (
                            <button
                                key={kind}
                                type="button"
                                className="timer-kind"
                                onClick={() => add(kind)}
                            >
                                <Icon size={18} />
                                <strong>{getTimerKindName(kind)}</strong>
                                <span>{texts[kind]}</span>
                            </button>
                        );
                    })}
                </div>
            </PanelSection>
        </PanelPage>
    );
}
