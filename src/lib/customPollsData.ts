// src/lib/customPollsData.ts

type Value = string | number | boolean | null | undefined;

interface Option {
    title: string;
    percent: number | null;
    winner: boolean;
}

const LIVE_PHASE = "live";

/** `{{option1}}`, `{{votes1}}`, `{{option2}}`...: un valor de cada opción, en su orden. Los que no hay quedan vacíos. */
export function numbered<T>(options: T[], values: Record<string, (option: T) => Value>) {
    return Object.fromEntries(
        options.flatMap((option, index) =>
            Object.entries(values).map(([name, read]) => [`${name}${index + 1}`, read(option) ?? ""])
        )
    );
}

/** Las variables que comparten la encuesta y la predicción (`amount`, los votos o los puntos). */
export function commonPollData<T extends Option>(
    options: T[],
    { title, phase, remaining, duration }: { title: string; phase: string; remaining: number; duration: number },
    amount: (option: T) => number | null
) {
    const open = phase === LIVE_PHASE;
    const top = Math.max(0, ...options.map(option => amount(option) ?? 0));
    const winner = options.find(option => option.winner);
    const names = (list: T[]) => list.map(option => option.title).join(", ");

    return {
        question: title,
        phase,
        time_percent: open && duration > 0 ? Math.min(100, Math.round((remaining / duration) * 100)) : 0,
        options: options.length,
        leader: top > 0 ? names(options.filter(option => amount(option) === top)) : "",
        winner: names(options.filter(option => option.winner)),
        winner_percentage: winner?.percent ?? "",
        ...numbered(options, {
            option: option => option.title,
            percentage: option => option.percent,
            // «leader» también en curso; «winner», solo al final
            state: option => (option.winner ? "winner" : top > 0 && amount(option) === top ? "leader" : "")
        })
    };
}
