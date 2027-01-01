// src/routes/(overlay)/polls/page.tsx

import { AnimatePresence, motion } from "framer-motion";

import { t } from "@wavyn/core/i18n";
import CustomOverlayRenderer from "@/components/CustomOverlay/CustomOverlayRenderer";
import {
    CARD_MOTION,
    OptionRow,
    type Phase,
    type StatusHistory,
    formatNumber,
    formatTime,
    ordered,
    overlayStyle,
    percent,
    remaining,
    textStyle,
    useStatusHistory,
    useTwitchPolls
} from "@/components/Polls/PollsOverlayParts";
import useEvent from "@/core/events/useEvent";
import { useFontStyles } from "@/hooks/useFont";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

import { commonPollData, numbered } from "@/lib/customPollsData";

import type { Poll } from "@wavyn/core/shared/Polls";
import type { PollsOverlaySettings } from "@/shared/models/PollsOverlaySettings";
import { MessageType } from "@/shared/socket/MessageType";

/** En curso o terminada (solo las que se vieron en curso, durante `resultSeconds`). */
function pollPhase(poll: Poll | null | undefined, history: StatusHistory, showsResult: (since: number) => boolean): Phase | null {
    if (!poll || !history) return null;
    if (poll.status === "ACTIVE") return "live";

    const ended = ["COMPLETED", "TERMINATED"].includes(poll.status) && history.seen("ACTIVE") && showsResult(history.since);

    return ended ? "ended" : null;
}

function PollCard({
    poll,
    now,
    phase,
    settings
}: Readonly<{ poll: Poll; now: number; phase: Phase; settings: PollsOverlaySettings }>) {
    const ended = phase === "ended";
    const hidden = !ended && settings.hideResults;
    const total = poll.choices.reduce((sum, choice) => sum + choice.votes, 0);
    const top = Math.max(0, ...poll.choices.map(choice => choice.votes));
    const choices = ordered(poll.choices, settings.order, hidden, choice => choice.votes);

    return (
        <motion.section
            {...CARD_MOTION}
            className={`polls-overlay__card${ended ? " polls-overlay__card--ended" : ""}`}
        >
            <header className="polls-overlay__header">
                <span className="polls-overlay__label">{t("pollsSection.poll")}</span>
                <span className={`polls-overlay__time${ended ? " polls-overlay__time--ended" : ""}`}>
                    {ended
                        ? poll.status === "TERMINATED"
                            ? t("app.polls.closed")
                            : t("app.polls.ended")
                        : formatTime(remaining(poll.startedAt, poll.duration, now))}
                </span>
            </header>

            <h2
                className="polls-overlay__title"
                style={textStyle(settings.titleStyle)}
            >
                {poll.title}
            </h2>

            <ul className="polls-overlay__options">
                {choices.map(choice => (
                    <OptionRow
                        key={choice.id}
                        title={choice.title}
                        share={percent(choice.votes, total)}
                        value={`${percent(choice.votes, total)}%`}
                        color={settings.accentColor}
                        hidden={hidden}
                        winner={ended && total > 0 && choice.votes === top}
                        style={textStyle(settings.optionStyle)}
                    />
                ))}
            </ul>

            <footer className="polls-overlay__footer">
                {hidden
                    ? t("app.polls.resultsWhenItEnds")
                    : t("app.polls.totalVotes", { count: total, total: formatNumber(total) })}
            </footer>
        </motion.section>
    );
}

/** La encuesta para el código personalizado: con los totales, los porcentajes y el tiempo ya calculados. */
function customPoll(poll: Poll, now: number, phase: Phase, settings: PollsOverlaySettings) {
    const ended = phase === "ended";
    const hidden = !ended && settings.hideResults;
    const total = poll.choices.reduce((sum, choice) => sum + choice.votes, 0);
    const top = Math.max(0, ...poll.choices.map(choice => choice.votes));
    const seconds = remaining(poll.startedAt, poll.duration, now);

    return {
        ...poll,
        phase,
        ended,
        resultsHidden: hidden,
        total: hidden ? null : total,
        remaining: seconds,
        timeText: ended ? t("app.polls.ended") : formatTime(seconds),
        choices: ordered(poll.choices, settings.order, hidden, choice => choice.votes).map(choice => ({
            id: choice.id,
            title: choice.title,
            votes: hidden ? null : choice.votes,
            percent: hidden ? null : percent(choice.votes, total),
            winner: ended && total > 0 && choice.votes === top
        }))
    };
}

/** Con los nombres cortos de las variables: {{question}}, {{option1}}, {{percentage1}}... */
function customPollData(poll: ReturnType<typeof customPoll> | null) {
    if (!poll) return { poll };

    return {
        ...commonPollData(poll.choices, poll, choice => choice.votes),
        time_left: poll.timeText,
        total_votes: poll.total ?? "",
        winner_votes: poll.choices.find(choice => choice.winner)?.votes ?? "",
        ...numbered(poll.choices, { votes: choice => choice.votes }),
        poll
    };
}

/** La encuesta de Twitch en curso; al terminar, el resultado unos segundos y desaparece. */
export default function PollsOverlay() {
    const { settings, loading, updateFromServer } = useOverlaySettingsOf("polls");
    const { polls, now } = useTwitchPolls();

    useFontStyles([settings.titleStyle, settings.optionStyle]);

    useEvent<PollsOverlaySettings>(MessageType.PollsSettingsUpdated, updated => updateFromServer(updated));

    const poll = polls?.poll;
    const history = useStatusHistory(poll, now);

    if (loading || !settings.visible) return null;

    const phase = pollPhase(poll, history, since => now - since < settings.resultSeconds * 1000);

    if (settings.custom.isCustom) {
        return (
            <main className="polls-overlay">
                <CustomOverlayRenderer
                    type="polls"
                    settings={settings.custom}
                    live
                    data={customPollData(phase && poll ? customPoll(poll, now, phase, settings) : null)}
                />
            </main>
        );
    }

    return (
        <main
            className="polls-overlay"
            style={overlayStyle(settings)}
        >
            <AnimatePresence mode="wait">
                {phase && poll && (
                    <PollCard
                        key={poll.id}
                        poll={poll}
                        now={now}
                        phase={phase}
                        settings={settings}
                    />
                )}
            </AnimatePresence>
        </main>
    );
}
