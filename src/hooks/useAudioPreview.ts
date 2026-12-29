// src/hooks/useAudioPreview.ts

import { useCallback, useEffect, useRef, useState } from "react";

import { resolveAssetUrl } from "@/lib/assetUrl";

function formatTime(seconds: number) {
    if (!Number.isFinite(seconds) || seconds < 0) {
        return "00:00";
    }

    const totalSeconds = Math.round(seconds);

    const minutes = Math.floor(totalSeconds / 60);

    const secs = totalSeconds % 60;

    return `${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export default function useAudioPreview() {
    const audio = useRef<HTMLAudioElement | null>(null);

    const animationFrame = useRef<number | null>(null);

    const durationRef = useRef(0);

    const [playing, setPlaying] = useState<string | null>(null);

    const [progress, setProgress] = useState(0);

    const [currentTime, setCurrentTime] = useState(0);

    const [duration, setDuration] = useState(0);

    const cancelAnimation = useCallback(() => {
        if (animationFrame.current !== null) {
            cancelAnimationFrame(animationFrame.current);

            animationFrame.current = null;
        }
    }, []);

    const update = useCallback(() => {
        function frame() {
            const element = audio.current;

            if (!element || element.paused || element.ended) {
                return;
            }

            const current = element.currentTime;

            const total = durationRef.current;

            setCurrentTime(current);

            if (total > 0) {
                setProgress(Math.min(100, (current / total) * 100));
            }

            animationFrame.current = requestAnimationFrame(frame);
        }

        frame();
    }, []);

    const stop = useCallback(() => {
        cancelAnimation();

        const element = audio.current;

        if (element) {
            element.pause();

            element.currentTime = 0;

            element.src = "";

            element.load();
        }

        audio.current = null;

        durationRef.current = 0;

        setPlaying(null);

        setProgress(0);

        setCurrentTime(0);

        setDuration(0);
    }, [cancelAnimation]);

    const play = useCallback(
        (path: string) => {
            if (playing === path) {
                stop();

                return;
            }

            stop();

            const src = resolveAssetUrl(path, "audio");

            if (!src) {
                return;
            }

            const element = new Audio();

            element.preload = "metadata";

            element.src = src;

            audio.current = element;

            function updateDuration() {
                if (audio.current !== element) {
                    return;
                }

                if (Number.isFinite(element.duration) && element.duration > 0) {
                    durationRef.current = element.duration;

                    setDuration(element.duration);
                }
            }

            element.addEventListener("loadedmetadata", updateDuration);

            element.addEventListener("durationchange", updateDuration);

            element.onended = () => {
                if (audio.current !== element) {
                    return;
                }

                cancelAnimation();

                const finalDuration = durationRef.current || element.currentTime;

                setCurrentTime(finalDuration);

                setProgress(100);

                setPlaying(null);

                audio.current = null;
            };

            setPlaying(path);

            void element
                .play()
                .then(() => {
                    cancelAnimation();

                    animationFrame.current = requestAnimationFrame(update);
                })
                .catch(() => {
                    if (audio.current === element) {
                        stop();
                    }
                });
        },

        [playing, stop, update, cancelAnimation]
    );

    useEffect(() => {
        return () => {
            cancelAnimation();

            if (audio.current) {
                audio.current.pause();

                audio.current.src = "";

                audio.current.load();

                audio.current = null;
            }
        };
    }, [cancelAnimation]);

    return {
        playing,

        progress,

        currentTime,

        duration,

        formattedCurrentTime: formatTime(currentTime),

        formattedDuration: formatTime(duration),

        play,

        stop
    };
}
