// src/hooks/useEventCountdown.ts

"use client";

import { useEffect, useMemo, useState } from "react";

interface Countdown {
    days: number;

    hours: number;

    minutes: number;

    seconds: number;

    finished: boolean;
}

const EMPTY_COUNTDOWN: Countdown = {
    days: 0,

    hours: 0,

    minutes: 0,

    seconds: 0,

    finished: false
};

export default function useEventCountdown(date: string, time: string) {
    const target = useMemo(() => {
        if (!date || !time) {
            return null;
        }

        const value = new Date(`${date}T${time}`);

        if (Number.isNaN(value.getTime())) {
            return null;
        }

        return value;
    }, [date, time]);

    const [countdown, setCountdown] = useState<Countdown>(EMPTY_COUNTDOWN);

    useEffect(() => {
        if (!target) {
            setCountdown(EMPTY_COUNTDOWN);

            return;
        }

        function update() {
            if (!target) {
                return;
            }

            const difference = target.getTime() - Date.now();

            if (difference <= 0) {
                setCountdown({
                    days: 0,

                    hours: 0,

                    minutes: 0,

                    seconds: 0,

                    finished: true
                });

                return;
            }

            const totalSeconds = Math.floor(difference / 1000);

            const days = Math.floor(totalSeconds / 86400);

            const hours = Math.floor((totalSeconds % 86400) / 3600);

            const minutes = Math.floor((totalSeconds % 3600) / 60);

            const seconds = totalSeconds % 60;

            setCountdown({
                days,

                hours,

                minutes,

                seconds,

                finished: false
            });
        }

        update();

        const interval = window.setInterval(update, 1000);

        return () => {
            window.clearInterval(interval);
        };
    }, [target]);

    return countdown;
}
