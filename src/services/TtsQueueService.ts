// src/services/TtsQueueService.ts

import type { TikTokVoice } from "@/shared/models/TtsVoice";

/** Los que esperan: con más, los nuevos no se leen. */
const MAX_WAITING = 20;
const TIMEOUT_MS = 60_000;

/** Lee los textos de uno en uno, en el orden en el que llegan. */
export default class TtsQueueService {
    private waiting: string[] = [];

    private reading = false;

    private audio: HTMLAudioElement | null = null;

    /** Termina el que suena, aunque le quede audio. */
    private finish: (() => void) | null = null;

    private stopped = new AbortController();

    voice: TikTokVoice | null = null;

    private volume = 1;

    setVolume(volume: number) {
        this.volume = Math.min(1, Math.max(0, volume));
        if (this.audio) this.audio.volume = this.volume;
    }

    add(text: string) {
        if (this.waiting.length >= MAX_WAITING) return;

        this.waiting.push(text);
        void this.readAll();
    }

    /** Se calla y olvida los que esperan. */
    stop() {
        this.waiting = [];
        this.stopped.abort();
        this.stopped = new AbortController();
        this.audio?.pause();
        this.finish?.();
    }

    private async readAll() {
        if (this.reading) return;

        this.reading = true;

        try {
            for (let text = this.waiting.shift(); text !== undefined; text = this.waiting.shift()) {
                // Uno que falla no calla a los siguientes
                await this.read(text, this.stopped.signal).catch(error => {
                    if (!(error instanceof DOMException && error.name === "AbortError")) {
                        console.error("[TTS] Error leyendo un mensaje:", error);
                    }
                });
            }
        } finally {
            this.reading = false;
        }
    }

    private async read(text: string, stopped: AbortSignal) {
        const response = await fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, voice: this.voice }),
            signal: AbortSignal.any([stopped, AbortSignal.timeout(TIMEOUT_MS)])
        });

        if (!response.ok) throw new Error(await response.text());

        const url = URL.createObjectURL(await response.blob());

        try {
            await this.play(url, stopped);
        } finally {
            this.audio = null;
            this.finish = null;
            URL.revokeObjectURL(url);
        }
    }

    private play(url: string, stopped: AbortSignal) {
        return new Promise<void>((resolve, reject) => {
            stopped.throwIfAborted();

            const audio = new Audio(url);

            audio.volume = this.volume;
            audio.addEventListener("ended", () => resolve(), { once: true });
            audio.addEventListener("error", () => reject(new Error(audio.error?.message)), { once: true });

            this.audio = audio;
            this.finish = resolve;
            audio.play().catch(reject);
        });
    }
}
