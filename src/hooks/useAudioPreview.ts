// src/hooks/useAudioPreview.ts

import { useCallback, useEffect, useRef, useState } from "react";

import { resolveAssetUrl } from "@/lib/assetUrl";

/** Escucha un sonido de la biblioteca, uno cada vez. Por dónde va lo lee `AudioProgress`, para no repintar más que la barra. */
export default function useAudioPreview() {
    const audio = useRef<HTMLAudioElement | null>(null);

    const [playing, setPlaying] = useState<string | null>(null);

    /** El último que ha sonado hasta el final. */
    const [ended, setEnded] = useState<string | null>(null);

    const release = useCallback(() => {
        const element = audio.current;

        audio.current = null;

        if (element) {
            element.onended = null;
            element.pause();
            element.src = "";
            element.load();
        }
    }, []);

    const stop = useCallback(() => {
        release();
        setPlaying(null);
        setEnded(null);
    }, [release]);

    const play = useCallback(
        (path: string, volume = 1) => {
            stop();

            const src = resolveAssetUrl(path, "audio");

            if (playing === path || !src) return;

            const element = new Audio(src);

            element.volume = volume;
            element.onended = () => {
                audio.current = null;
                setPlaying(null);
                setEnded(path);
            };

            audio.current = element;
            setPlaying(path);

            void element.play().catch(() => {
                if (audio.current === element) stop();
            });
        },
        [playing, stop]
    );

    /** El de lo que está sonando. */
    const setVolume = useCallback((volume: number) => {
        if (audio.current) audio.current.volume = volume;
    }, []);

    /** Los segundos que lleva lo que está sonando. */
    const getCurrentTime = useCallback(() => audio.current?.currentTime ?? 0, []);

    useEffect(() => release, [release]);

    return { playing, ended, play, stop, setVolume, getCurrentTime };
}
