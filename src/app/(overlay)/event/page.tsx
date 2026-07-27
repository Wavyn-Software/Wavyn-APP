// src/app/(overlay)/event/page.tsx

"use client";

import useEventCountdown from "@/hooks/useEventCountdown";
import useEventSettings from "@/hooks/useEventSettings";

function formatDate(value: string) {
    if (!value) {
        return "";
    }

    const [year, month, day] = value.split("-");

    return `${day}/${month}/${year}`;
}

function formatNumber(value: number) {
    return String(value).padStart(2, "0");
}

export default function EventOverlay() {
    const { settings, loading } = useEventSettings();

    const countdown = useEventCountdown(
        settings.date,

        settings.time
    );

    if (loading) {
        return null;
    }

    const remaining = countdown.finished
        ? "00:00:00"
        : `${countdown.days > 0 ? `${countdown.days}d ` : ""}${formatNumber(countdown.hours)}:${formatNumber(
              countdown.minutes
          )}:${formatNumber(countdown.seconds)}`;

    return (
        <main className="event-overlay">
            <div className="event-overlay__content">
                <h1>{settings.title}</h1>

                <h2>{settings.subtitle}</h2>

                <div className="event-overlay__date">{formatDate(settings.date)}</div>

                <div className="event-overlay__time">{settings.time}</div>

                <div className="event-overlay__countdown">{remaining}</div>
            </div>
        </main>
    );
}
