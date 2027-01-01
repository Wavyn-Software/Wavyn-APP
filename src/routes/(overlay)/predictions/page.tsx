// src/routes/(overlay)/predictions/page.tsx

import { t } from "@wavyn/core/i18n";
import { AnimatePresence, motion } from "framer-motion";
import type { CSSProperties } from "react";

import CustomOverlayRenderer from "@/components/CustomOverlay/CustomOverlayRenderer";
import {
    CARD_MOTION,
    OUTCOME_COLORS,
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

import type { Prediction } from "@wavyn/core/shared/Polls";
import { commonPollData, numbered } from "@/lib/customPollsData";

import type { PollsOverlaySettings } from "@/shared/models/PollsOverlaySettings";
import { MessageType } from "@/shared/socket/MessageType";

const STATUS_TEXT: Record<Exclude<Phase, "live" | "ended">, string> = {
    get locked() {
        return t("app.predictions.bettingClosed");
    },
    get resolved() {
        return t("app.predictions.resolved");
    },
    get canceled() {
        return t("app.alertCard.canceled");
    }
};

/**
 * Con las apuestas abiertas, siempre. Al cerrarse se ve lo apostado `resultSeconds` y desaparece; vuelve al
 * resolverse (con el ganador) o cancelarse. Solo de las que se vieron abiertas o cerradas.
 */
function predictionPhase(
    prediction: Prediction | null | undefined,
    history: StatusHistory,
    showsResult: (since: number) => boolean
): Phase | null {
    if (!prediction || !history) return null;
    if (prediction.status === "ACTIVE") return "live";
    if (!showsResult(history.since)) return null;

    if (prediction.status === "LOCKED") return history.seen("ACTIVE") ? "locked" : null;
    if (prediction.status === "RESOLVED") return history.seen("ACTIVE", "LOCKED") ? "resolved" : null;
    if (prediction.status === "CANCELED") return history.seen("ACTIVE", "LOCKED") ? "canceled" : null;

    return null;
}

function statusText(prediction: Prediction, phase: Phase, now: number) {
    if (phase === "live" || phase === "ended") {
        return t("app.predictions.bettingOpen", { time: formatTime(remaining(prediction.startedAt, prediction.window, now)) });
    }

    return STATUS_TEXT[phase];
}

function PredictionCard({
    prediction,
    now,
    phase,
    settings
}: Readonly<{ prediction: Prediction; now: number; phase: Phase; settings: PollsOverlaySettings }>) {
    const live = phase === "live";
    const hidden = live && settings.hideResults;
    const total = prediction.outcomes.reduce((sum, outcome) => sum + outcome.points, 0);
    const winner = phase === "resolved" ? prediction.outcomes.find(outcome => outcome.id === prediction.winnerId) : undefined;
    const outcomes = ordered(prediction.outcomes, settings.order, hidden, outcome => outcome.points);

    const colorOf = (color: string) => OUTCOME_COLORS[color] ?? settings.accentColor;

    return (
        <motion.section
            {...CARD_MOTION}
            className={`polls-overlay__card${live ? "" : " polls-overlay__card--ended"}`}
        >
            <header className="polls-overlay__header">
                <span className="polls-overlay__label">{t("pollsSection.prediction")}</span>
                <span className={`polls-overlay__time${live ? "" : " polls-overlay__time--ended"}`}>
                    {statusText(prediction, phase, now)}
                </span>
            </header>

            <h2
                className="polls-overlay__title"
                style={textStyle(settings.titleStyle)}
            >
                {prediction.title}
            </h2>

            {winner && (
                <div
                    className="polls-overlay__winner"
                    style={{ "--bar-color": colorOf(winner.color) } as CSSProperties}
                >
                    <span className="polls-overlay__winner-label">{t("app.predictions.winner")}</span>
                    <strong
                        className="polls-overlay__winner-title"
                        style={textStyle(settings.optionStyle)}
                    >
                        {winner.title}
                    </strong>
                    <span className="polls-overlay__winner-stats">
                        {t("app.predictions.winners", { count: winner.users, points: total })}
                        {winner.points > 0 && ` · 1:${(total / winner.points).toFixed(2)}`}
                    </span>
                </div>
            )}

            {phase !== "canceled" && (
                <ul className="polls-overlay__options">
                    {outcomes.map(outcome => (
                        <OptionRow
                            key={outcome.id}
                            title={outcome.title}
                            share={percent(outcome.points, total)}
                            value={`${percent(outcome.points, total)}% · ${formatNumber(outcome.points)}`}
                            color={colorOf(outcome.color)}
                            hidden={hidden}
                            winner={outcome.id === winner?.id}
                            loser={!!winner && outcome.id !== winner.id}
                            style={textStyle(settings.optionStyle)}
                        />
                    ))}
                </ul>
            )}

            <footer className="polls-overlay__footer">
                {phase === "canceled"
                    ? t("app.predictions.thePointsBetHaveBeenRefunded")
                    : hidden
                      ? t("app.predictions.betsShownWhenBettingCloses")
                      : t("app.predictions.pointsBet", { points: formatNumber(total) })}
            </footer>
        </motion.section>
    );
}

/** La predicción para el código personalizado: con los totales, los porcentajes y el estado en texto. */
function customPrediction(prediction: Prediction, now: number, phase: Phase, settings: PollsOverlaySettings) {
    const hidden = phase === "live" && settings.hideResults;
    const total = prediction.outcomes.reduce((sum, outcome) => sum + outcome.points, 0);
    const resolved = phase === "resolved";

    return {
        ...prediction,
        phase,
        resultsHidden: hidden,
        total: hidden ? null : total,
        remaining: remaining(prediction.startedAt, prediction.window, now),
        statusText: statusText(prediction, phase, now),
        winner: resolved ? (prediction.outcomes.find(outcome => outcome.id === prediction.winnerId) ?? null) : null,
        outcomes: ordered(prediction.outcomes, settings.order, hidden, outcome => outcome.points).map(outcome => ({
            ...outcome,
            points: hidden ? null : outcome.points,
            users: hidden ? null : outcome.users,
            percent: hidden ? null : percent(outcome.points, total),
            colorHex: OUTCOME_COLORS[outcome.color] ?? outcome.color,
            winner: resolved && outcome.id === prediction.winnerId
        }))
    };
}

/** Con los nombres cortos de las variables: {{question}}, {{option1}}, {{percentage1}}... */
function customPredictionData(prediction: ReturnType<typeof customPrediction> | null) {
    if (!prediction) return { prediction };

    const { outcomes, total, window: duration } = prediction;
    const winner = outcomes.find(outcome => outcome.winner);
    const odds = (points: number | null) => (total && points ? (total / points).toFixed(2) : "");

    return {
        ...commonPollData(outcomes, { ...prediction, duration }, outcome => outcome.points),
        status: prediction.statusText,
        time_left: prediction.phase === "live" ? formatTime(prediction.remaining) : "",
        total_points: total ?? "",
        total_users: prediction.resultsHidden ? "" : outcomes.reduce((sum, outcome) => sum + (outcome.users ?? 0), 0),
        winner_points: winner?.points ?? "",
        winner_users: winner?.users ?? "",
        winner_odds: odds(winner?.points ?? null),
        winner_color: winner?.colorHex ?? "",
        ...numbered(outcomes, {
            points: outcome => outcome.points,
            users: outcome => outcome.users,
            odds: outcome => odds(outcome.points),
            color: outcome => outcome.colorHex
        }),
        prediction
    };
}

/** La predicción de Twitch en curso, lo apostado al cerrarse las apuestas y el ganador al resolverse. */
export default function PredictionsOverlay() {
    const { settings, loading, updateFromServer } = useOverlaySettingsOf("predictions");
    const { polls, now } = useTwitchPolls();

    useFontStyles([settings.titleStyle, settings.optionStyle]);

    useEvent<PollsOverlaySettings>(MessageType.PredictionsSettingsUpdated, updated => updateFromServer(updated));

    const prediction = polls?.prediction;
    const history = useStatusHistory(prediction, now);

    if (loading || !settings.visible) return null;

    const phase = predictionPhase(prediction, history, since => now - since < settings.resultSeconds * 1000);

    if (settings.custom.isCustom) {
        return (
            <main className="polls-overlay">
                <CustomOverlayRenderer
                    type="predictions"
                    settings={settings.custom}
                    live
                    data={customPredictionData(phase && prediction ? customPrediction(prediction, now, phase, settings) : null)}
                />
            </main>
        );
    }

    // Las apuestas (abiertas y cerradas) y el resultado son tarjetas distintas: la del resultado vuelve a entrar
    const key =
        prediction && phase ? `${prediction.id}:${phase === "resolved" || phase === "canceled" ? "result" : "bets"}` : null;

    return (
        <main
            className="polls-overlay"
            style={overlayStyle(settings)}
        >
            <AnimatePresence mode="wait">
                {phase && prediction && key && (
                    <PredictionCard
                        key={key}
                        prediction={prediction}
                        now={now}
                        phase={phase}
                        settings={settings}
                    />
                )}
            </AnimatePresence>
        </main>
    );
}
