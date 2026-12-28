// src/services/AlertAudioService.ts

import { t } from "@wavyn/core/i18n";
import { isPlural, resolvePluralText } from "@/lib/alertText";
import { resolveAssetUrl } from "@/lib/assetUrl";

import { sleep } from "@/lib/sleep";
import type { AlertView } from "@/shared/models/AlertView";

/** Volumen de 0 a 1 (sin definir o no válido: 1). */
function toVolume(value: number | undefined) {
    return typeof value === "number" && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1;
}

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
        const soundUrl = resolveAssetUrl(alert.sound, "audio");

        const text = [resolvePluralText(alert.subtitle, isPlural(alert)), alert.payload?.message]
            .filter(Boolean)
            .join(" ")
            .replace(/_+/g, " ")
            .trim();

        const voice = alert.tts?.voice?.trim();

        // Empezamos a generar el TTS inmediatamente
        const ttsPromise = text && voice ? this.generateTts(text, voice) : null;

        // Mientras TikTok genera el audio, reproducimos el sonido
        if (soundUrl) {
            await this.playAudio(soundUrl, toVolume(alert.soundVolume));
        }

        // Cuando termina el sonido, esperamos al TTS si todavía
        // no ha terminado y lo reproducimos
        if (ttsPromise) {
            await sleep(1000);

            const audioBlob = await ttsPromise;

            if (audioBlob) {
                await this.playTtsAudio(audioBlob, toVolume(alert.tts?.volume));
                await sleep(1000);
            }
        }
    }

    private async playAudio(url: string, volume: number): Promise<void> {
        await new Promise<void>(resolve => {
            const audio = new Audio(url);

            audio.volume = volume;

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

    private async generateTts(text: string, voice: string): Promise<Blob | null> {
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
                throw new Error(await response.text());
            }

            return await response.blob();
        } catch (error) {
            console.error("[TTS] Error generando:", error);

            return null;
        }
    }

    private async playTtsAudio(audioBlob: Blob, volume: number): Promise<void> {
        const url = URL.createObjectURL(audioBlob);

        const audio = new Audio(url);

        audio.volume = volume;

        await new Promise<void>((resolve, reject) => {
            const cleanup = () => {
                URL.revokeObjectURL(url);
            };

            audio.addEventListener(
                "ended",
                () => {
                    cleanup();

                    resolve();
                },
                {
                    once: true
                }
            );

            audio.addEventListener(
                "error",
                () => {
                    cleanup();

                    reject(new Error(t("app.alertAudioService.couldntPlayTheTTSAudio")));
                },
                {
                    once: true
                }
            );

            void audio.play().catch(error => {
                cleanup();

                reject(error);
            });
        });
    }
}

export default new AlertAudioService();
