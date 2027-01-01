// src/components/Assets/AudioProgress.tsx

import { useEffect, useRef, useState } from "react";

import { resolveAssetUrl } from "@/lib/assetUrl";
import { getAudioDuration } from "@/lib/audioDuration";

interface Props {
    path: string;
    playing: boolean;
    /** Si ha sonado hasta el final. */
    ended: boolean;
    getCurrentTime: () => number;
}

/** «01:02.345». */
function formatTime(seconds: number) {
    const ms = Math.max(0, Math.round(seconds * 1000));
    const pad = (value: number, length = 2) => String(value).padStart(length, "0");

    return `${pad(Math.floor(ms / 60_000))}:${pad(Math.floor(ms / 1000) % 60)}.${pad(ms % 1000, 3)}`;
}

/** La barra de un sonido, con el tiempo que lleva y el total, al milisegundo. */
export default function AudioProgress({ path, playing, ended, getCurrentTime }: Readonly<Props>) {
    const bar = useRef<HTMLDivElement>(null);
    const time = useRef<HTMLSpanElement>(null);

    const [loaded, setLoaded] = useState<{ path: string; duration: number | null } | null>(null);
    const duration = loaded?.path === path ? loaded.duration : null;

    useEffect(() => {
        const url = resolveAssetUrl(path, "audio");
        let active = true;

        if (url) {
            void getAudioDuration(url).then(duration => active && setLoaded({ path, duration }));
        }

        return () => {
            active = false;
        };
    }, [path]);

    // En cada fotograma y sin pasar por React: la barra avanza seguida
    useEffect(() => {
        function draw(seconds: number) {
            const current = duration === null ? seconds : Math.min(seconds, duration);

            if (bar.current) bar.current.style.transform = `scaleX(${duration ? current / duration : 0})`;
            if (time.current) time.current.textContent = formatTime(current);
        }

        if (!playing) {
            draw(ended ? (duration ?? 0) : 0);

            return;
        }

        let frame = requestAnimationFrame(function next() {
            draw(getCurrentTime());
            frame = requestAnimationFrame(next);
        });

        return () => cancelAnimationFrame(frame);
    }, [playing, ended, duration, getCurrentTime]);

    return (
        <>
            <div className="asset-preview-progress">
                <div
                    ref={bar}
                    className="asset-preview-progress-bar"
                />
            </div>

            <div className="asset-preview-progress-info">
                <span ref={time} />
                <span>{duration === null ? "--:--" : formatTime(duration)}</span>
            </div>
        </>
    );
}
