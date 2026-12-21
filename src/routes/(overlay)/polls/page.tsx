// src/routes/(overlay)/polls/page.tsx

import { type CSSProperties, useEffect, useRef, useState } from "react";

import useEvent from "@/core/events/useEvent";
import { useFontStyles } from "@/hooks/useFont";
import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";
import { apiRequest } from "@/lib/api";

import type { Poll, Polls, Prediction } from "@/shared/models/Polls";
import type { PollsOverlaySettings, PollsTextStyle } from "@/shared/models/PollsOverlaySettings";
import { MessageType } from "@/shared/socket/MessageType";
import CustomOverlayRenderer from "@/components/CustomOverlay/CustomOverlayRenderer";

/** Cada cuánto se pregunta a Twitch por la encuesta y la predicción. */
const REFRESH_MS = 3000;

/** Los colores de los resultados de una predicción en Twitch. */
const OUTCOME_COLORS: Record<string, string> = { BLUE: "#387AFF", PINK: "#F5009B" };

const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const percent = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);

/** Segundos que le quedan (encuesta) o a las apuestas (predicción); 0 si ya han pasado. */
function remaining(startedAt: string | null, seconds: number, now: number) {
    if (!startedAt) return 0;

    return Math.max(0, Math.round((Date.parse(startedAt) + seconds * 1000 - now) / 1000));
}

function textStyle(style: PollsTextStyle): CSSProperties {
    return {
        fontFamily: style.fontFamily,
        fontSize: `${style.fontSize}px`,
        fontWeight: style.fontWeight,
        color: style.color
    };
}

/** El fondo con su opacidad (#RRGGBB + alfa). */
function background(color: string, opacity: number) {
    const alpha = Math.round(Math.min(1, Math.max(0, opacity)) * 255)
        .toString(16)
        .padStart(2, "0");

    return /^#[0-9a-f]{6}$/i.test(color) ? `${color}${alpha}` : color;
}

/**
 * Cuándo se vio terminada cada una: el resultado se queda `resultSeconds` desde entonces. Solo las que se vieron en
 * curso: al abrir el overlay no aparece el resultado de una antigua.
 */
function useEndedAt(item: { id: string } | null | undefined, active: boolean) {
    const seenActive = useRef(new Set<string>());
    const endedAt = useRef(new Map<string, number>());

    if (item) {
        if (active) {
            seenActive.current.add(item.id);
        } else if (seenActive.current.has(item.id) && !endedAt.current.has(item.id)) {
            endedAt.current.set(item.id, Date.now());
        }
    }

    return item ? endedAt.current.get(item.id) : undefined;
}

function PollCard({
    poll,
    now,
    ended,
    settings
}: Readonly<{ poll: Poll; now: number; ended: boolean; settings: PollsOverlaySettings }>) {
    const total = poll.choices.reduce((sum, choice) => sum + choice.votes, 0);
    const top = Math.max(0, ...poll.choices.map(choice => choice.votes));

    return (
        <section className="polls-overlay__card">
            <header className="polls-overlay__header">
                <span className="polls-overlay__label">Encuesta</span>
                <span className="polls-overlay__time">
                    {ended ? "Resultado" : formatTime(remaining(poll.startedAt, poll.duration, now))}
                </span>
            </header>

            <h2
                className="polls-overlay__title"
                style={textStyle(settings.titleStyle)}
            >
                {poll.title}
            </h2>

            <ul className="polls-overlay__options">
                {poll.choices.map(choice => {
                    const share = percent(choice.votes, total);
                    const winner = ended && total > 0 && choice.votes === top;

                    return (
                        <li
                            key={choice.id}
                            className={`polls-overlay__option${winner ? " polls-overlay__option--winner" : ""}`}
                            style={{ ...textStyle(settings.optionStyle), "--bar-color": settings.accentColor } as CSSProperties}
                        >
                            <span
                                className="polls-overlay__bar"
                                style={{ width: `${share}%` }}
                            />
                            <span className="polls-overlay__option-title">{choice.title}</span>
                            <span className="polls-overlay__option-value">{share}%</span>
                        </li>
                    );
                })}
            </ul>

            <footer className="polls-overlay__footer">
                {total.toLocaleString("es-ES")} {total === 1 ? "voto" : "votos"}
            </footer>
        </section>
    );
}

function PredictionCard({
    prediction,
    now,
    settings
}: Readonly<{ prediction: Prediction; now: number; settings: PollsOverlaySettings }>) {
    const total = prediction.outcomes.reduce((sum, outcome) => sum + outcome.points, 0);
    const resolved = prediction.status === "RESOLVED";
    const status =
        prediction.status === "ACTIVE"
            ? `Apuestas abiertas · ${formatTime(remaining(prediction.startedAt, prediction.window, now))}`
            : prediction.status === "LOCKED"
              ? "Apuestas cerradas"
              : "Resultado";

    return (
        <section className="polls-overlay__card">
            <header className="polls-overlay__header">
                <span className="polls-overlay__label">Predicción</span>
                <span className="polls-overlay__time">{status}</span>
            </header>

            <h2
                className="polls-overlay__title"
                style={textStyle(settings.titleStyle)}
            >
                {prediction.title}
            </h2>

            <ul className="polls-overlay__options">
                {prediction.outcomes.map(outcome => {
                    const share = percent(outcome.points, total);
                    const winner = resolved && outcome.id === prediction.winnerId;
                    const loser = resolved && !winner;

                    return (
                        <li
                            key={outcome.id}
                            className={`polls-overlay__option${winner ? " polls-overlay__option--winner" : ""}${loser ? " polls-overlay__option--loser" : ""}`}
                            style={
                                {
                                    ...textStyle(settings.optionStyle),
                                    "--bar-color": OUTCOME_COLORS[outcome.color] ?? settings.accentColor
                                } as CSSProperties
                            }
                        >
                            <span
                                className="polls-overlay__bar"
                                style={{ width: `${share}%` }}
                            />
                            <span className="polls-overlay__option-title">{outcome.title}</span>
                            <span className="polls-overlay__option-value">
                                {share}% · {outcome.points.toLocaleString("es-ES")}
                            </span>
                        </li>
                    );
                })}
            </ul>

            <footer className="polls-overlay__footer">{total.toLocaleString("es-ES")} puntos apostados</footer>
        </section>
    );
}

/** La encuesta para el código personalizado: con los totales, los porcentajes y el tiempo ya calculados. */
function customPoll(poll: Poll, now: number, ended: boolean) {
    const total = poll.choices.reduce((sum, choice) => sum + choice.votes, 0);
    const top = Math.max(0, ...poll.choices.map(choice => choice.votes));
    const seconds = remaining(poll.startedAt, poll.duration, now);

    return {
        ...poll,
        total,
        ended,
        remaining: seconds,
        timeText: ended ? "Resultado" : formatTime(seconds),
        choices: poll.choices.map(choice => ({
            ...choice,
            percent: percent(choice.votes, total),
            winner: ended && total > 0 && choice.votes === top
        }))
    };
}

/** La predicción para el código personalizado: con los totales, los porcentajes y el estado en texto. */
function customPrediction(prediction: Prediction, now: number) {
    const total = prediction.outcomes.reduce((sum, outcome) => sum + outcome.points, 0);
    const seconds = remaining(prediction.startedAt, prediction.window, now);
    const resolved = prediction.status === "RESOLVED";

    return {
        ...prediction,
        total,
        remaining: seconds,
        statusText:
            prediction.status === "ACTIVE"
                ? `Apuestas abiertas · ${formatTime(seconds)}`
                : prediction.status === "LOCKED"
                  ? "Apuestas cerradas"
                  : "Resultado",
        outcomes: prediction.outcomes.map(outcome => ({
            ...outcome,
            percent: percent(outcome.points, total),
            colorHex: OUTCOME_COLORS[outcome.color] ?? outcome.color,
            winner: resolved && outcome.id === prediction.winnerId
        }))
    };
}

/** La encuesta y la predicción de Twitch en curso, y su resultado unos segundos al terminar. */
export default function PollsOverlay() {
    const { settings, loading, updateFromServer } = useOverlaySettingsOf("polls");

    const [polls, setPolls] = useState<Polls | null>(null);
    const [now, setNow] = useState(() => Date.now());

    useFontStyles([settings.titleStyle, settings.optionStyle]);

    useEvent<PollsOverlaySettings>(MessageType.PollsSettingsUpdated, updated => updateFromServer(updated));

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            try {
                const data = await apiRequest<Polls>("/api/twitch/polls");
                if (!cancelled) setPolls(data);
            } catch {
                // Sin conexión con Twitch: se vuelve a intentar
            }
        };

        void load();
        const refresh = window.setInterval(() => void load(), REFRESH_MS);
        const clock = window.setInterval(() => setNow(Date.now()), 1000);

        return () => {
            cancelled = true;
            window.clearInterval(refresh);
            window.clearInterval(clock);
        };
    }, []);

    const poll = polls?.poll;
    const prediction = polls?.prediction;
    const pollActive = poll?.status === "ACTIVE";
    const predictionActive = prediction?.status === "ACTIVE" || prediction?.status === "LOCKED";

    const pollEndedAt = useEndedAt(poll, pollActive);
    const predictionEndedAt = useEndedAt(prediction, predictionActive);

    if (loading || !settings.visible) return null;

    const showsResult = (endedAt: number | undefined) => endedAt !== undefined && now - endedAt < settings.resultSeconds * 1000;

    const showPoll =
        settings.showPoll &&
        poll &&
        (pollActive || (["COMPLETED", "TERMINATED"].includes(poll.status) && showsResult(pollEndedAt)));
    const showPrediction =
        settings.showPrediction &&
        prediction &&
        (predictionActive || (prediction.status === "RESOLVED" && showsResult(predictionEndedAt)));

    if (settings.custom.isCustom) {
        return (
            <main className="polls-overlay">
                <CustomOverlayRenderer
                    type="polls"
                    settings={settings.custom}
                    live
                    data={{
                        poll: showPoll && poll ? customPoll(poll, now, !pollActive) : null,
                        prediction: showPrediction && prediction ? customPrediction(prediction, now) : null
                    }}
                />
            </main>
        );
    }

    return (
        <main
            className="polls-overlay"
            style={
                {
                    "--card-width": `${settings.width}px`,
                    "--card-background": background(settings.backgroundColor, settings.backgroundOpacity)
                } as CSSProperties
            }
        >
            {showPoll && poll && (
                <PollCard
                    poll={poll}
                    now={now}
                    ended={!pollActive}
                    settings={settings}
                />
            )}

            {showPrediction && prediction && (
                <PredictionCard
                    prediction={prediction}
                    now={now}
                    settings={settings}
                />
            )}
        </main>
    );
}
