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
            setCountdown(current => {
                if (
                    current.days === 0 &&
                    current.hours === 0 &&
                    current.minutes === 0 &&
                    current.seconds === 0 &&
                    !current.finished
                ) {
                    return current;
                }

                return EMPTY_COUNTDOWN;
            });

            return;
        }

        const targetDate = target;

        let interval: number | null = null;

        function update() {
            const difference = targetDate.getTime() - Date.now();

            if (difference <= 0) {
                setCountdown(current => {
                    if (
                        current.days === 0 &&
                        current.hours === 0 &&
                        current.minutes === 0 &&
                        current.seconds === 0 &&
                        current.finished
                    ) {
                        return current;
                    }

                    return {
                        days: 0,
                        hours: 0,
                        minutes: 0,
                        seconds: 0,
                        finished: true
                    };
                });

                if (interval !== null) {
                    window.clearInterval(interval);
                    interval = null;
                }

                return;
            }

            const totalSeconds = Math.floor(difference / 1000);

            const days = Math.floor(totalSeconds / 86400);

            const hours = Math.floor((totalSeconds % 86400) / 3600);

            const minutes = Math.floor((totalSeconds % 3600) / 60);

            const seconds = totalSeconds % 60;

            setCountdown(current => {
                if (
                    current.days === days &&
                    current.hours === hours &&
                    current.minutes === minutes &&
                    current.seconds === seconds &&
                    !current.finished
                ) {
                    return current;
                }

                return {
                    days,
                    hours,
                    minutes,
                    seconds,
                    finished: false
                };
            });
        }

        update();

        interval = window.setInterval(update, 1000);

        return () => {
            if (interval !== null) {
                window.clearInterval(interval);
            }
        };
    }, [target]);

    return countdown;
}
