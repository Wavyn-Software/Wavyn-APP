// src/hooks/useAudioPreview.ts
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { resolveAlertAssetUrl } from "@/components/Alerts/resolveAlertAssetUrl";

function formatTime(seconds: number) {
    if (!Number.isFinite(seconds)) {
        return "00:00";
    }

    const minutes = Math.floor(seconds / 60);

    const secs = Math.floor(seconds % 60);

    return `${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export default function useAudioPreview() {
    const audio = useRef<HTMLAudioElement | null>(null);

    const [playing, setPlaying] = useState<string | null>(null);

    const [progress, setProgress] = useState(0);

    const [currentTime, setCurrentTime] = useState(0);

    const [duration, setDuration] = useState(0);

    useEffect(() => {
        const element = audio.current;

        return () => {
            element?.pause();

            if (element) {
                element.currentTime = 0;
            }
        };
    }, []);

    const stop = useCallback(() => {
        if (!audio.current) {
            return;
        }

        audio.current.pause();
        audio.current.currentTime = 0;

        audio.current.ontimeupdate = null;
        audio.current.onended = null;

        audio.current = null;

        setPlaying(null);
        setProgress(0);
        setCurrentTime(0);
        setDuration(0);
    }, []);

    const play = useCallback(
        (path: string) => {
            if (playing === path) {
                stop();

                return;
            }

            stop();

            const src = resolveAlertAssetUrl(path, "audio");

            if (!src) {
                return;
            }

            const element = new Audio(src);
            element.onloadedmetadata = () => {
                setDuration(element.duration);
            };

            element.ontimeupdate = () => {
                setCurrentTime(element.currentTime);

                if (element.duration > 0) {
                    setProgress((element.currentTime / element.duration) * 100);
                }
            };

            element.onended = () => {
                setPlaying(null);
                setProgress(0);
                setCurrentTime(0);
                setDuration(0);

                audio.current = null;
            };

            audio.current = element;

            setPlaying(path);

            void element.play();
        },
        [playing, stop]
    );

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
