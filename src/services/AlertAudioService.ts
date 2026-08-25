// src/services/AlertAudioService.ts

"use client";

import { resolveAlertAssetUrl } from "@/components/Alerts/resolveAlertAssetUrl";

import type { AlertView } from "@/shared/models/AlertView";

class AlertAudioService {
    private queue: Promise<void> = Promise.resolve();

    private readonly playing = new Map<string, Promise<void>>();

    play(alert: AlertView): Promise<void> {
        const existing = this.playing.get(alert.id);

        if (existing) {
            return existing;
        }

        const task = this.queue.then(() => this.playAlert(alert));

        const trackedTask = task.finally(() => {
            this.playing.delete(alert.id);
        });

        this.playing.set(alert.id, trackedTask);

        this.queue = trackedTask.catch(() => undefined);

        return trackedTask;
    }

    private async playAlert(alert: AlertView): Promise<void> {
        const soundUrl = resolveAlertAssetUrl(alert.sound, "audio");

        if (soundUrl) {
            await this.playAudio(soundUrl);
        }

        await this.playTts(alert);
    }

    private async playAudio(url: string): Promise<void> {
        await new Promise<void>(resolve => {
            const audio = new Audio(url);

            const finish = () => {
                audio.removeEventListener("ended", finish);

                audio.removeEventListener("error", finish);

                resolve();
            };

            audio.addEventListener("ended", finish, {
                once: true
            });

            audio.addEventListener("error", finish, {
                once: true
            });

            audio.currentTime = 0;

            void audio.play().catch(finish);
        });
    }

    private async playTts(alert: AlertView): Promise<void> {
        if (!alert.tts?.enabled || !alert.tts.voice) {
            return;
        }

        const text = [alert.subtitle, alert.payload?.message].filter(Boolean).join(" ");

        console.log("[TTS] Enviando:", {
            text,
            voice: alert.tts.voice
        });

        const response = await fetch("/api/tts", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                text,
                voice: alert.tts.voice
            })
        });

        if (!response.ok) {
            const error = await response.text();

            console.error("[TTS] Error:", response.status, error);

            return;
        }

        const blob = await response.blob();

        const url = URL.createObjectURL(blob);

        const audio = new Audio(url);

        await audio.play();

        audio.addEventListener("ended", () => {
            URL.revokeObjectURL(url);
        });
    }
}

export default new AlertAudioService();
