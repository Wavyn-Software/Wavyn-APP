// src/services/TtsPreviewService.ts

import { t } from "@wavyn/core/i18n";
import type { TikTokVoice } from "@/shared/models/TtsVoice";

export type TtsPreviewState = "idle" | "loading" | "playing";

class TtsPreviewService {
    private audio: HTMLAudioElement | null = null;

    private url: string | null = null;

    private state: TtsPreviewState = "idle";

    private voiceId: TikTokVoice | undefined;

    private readonly listeners = new Set<(state: TtsPreviewState, voiceId: TikTokVoice | undefined) => void>();

    getState() {
        return this.state;
    }

    getVoiceId() {
        return this.voiceId;
    }

    subscribe(listener: (state: TtsPreviewState, voiceId: TikTokVoice | undefined) => void) {
        this.listeners.add(listener);

        return () => {
            this.listeners.delete(listener);
        };
    }

    private setState(state: TtsPreviewState) {
        this.state = state;

        for (const listener of this.listeners) {
            listener(state, this.voiceId);
        }
    }

    private cleanup() {
        if (this.audio) {
            this.audio.pause();
            this.audio.src = "";
            this.audio = null;
        }

        if (this.url) {
            URL.revokeObjectURL(this.url);
            this.url = null;
        }

        this.setState("idle");

        this.voiceId = undefined;
    }

    stop() {
        this.cleanup();
    }

    /** El volumen de la prueba que suena, de 0 a 1. */
    setVolume(volume: number) {
        if (this.audio) this.audio.volume = Math.min(1, Math.max(0, volume));
    }

    async play(text: string, voice: TikTokVoice, volume = 1) {
        this.stop();

        this.voiceId = voice;

        this.setState("loading");

        try {
            const response = await fetch("/api/tts", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    text,
                    voice
                })
            });

            if (!response.ok) {
                const payload = (await response.json().catch(() => null)) as { error?: string } | null;

                throw new Error(
                    payload?.error ?? t("app.ttsPreviewService.couldntGenerateTheAudioHTTP", { status: response.status })
                );
            }

            const blob = await response.blob();

            this.url = URL.createObjectURL(blob);

            this.audio = new Audio(this.url);
            this.setVolume(volume);

            this.audio.addEventListener("ended", () => this.cleanup(), {
                once: true
            });

            this.audio.addEventListener("error", () => this.cleanup(), {
                once: true
            });

            this.setState("playing");

            await this.audio.play();
        } catch (error) {
            this.cleanup();

            throw error;
        }
    }
}

export default new TtsPreviewService();
