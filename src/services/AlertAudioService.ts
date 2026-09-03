// src/services/AlertAudioService.ts

"use client";

import { isPlural, resolvePluralText } from "@/components/Alerts/Alert";
import { resolveAlertAssetUrl } from "@/components/Alerts/resolveAlertAssetUrl";

import { sleep } from "@/s.utils/util";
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
            await this.playAudio(soundUrl);
        }

        // Cuando termina el sonido, esperamos al TTS si todavía
        // no ha terminado y lo reproducimos
        if (ttsPromise) {
            await sleep(1000);

            const audioBlob = await ttsPromise;

            if (audioBlob) {
                await this.playTtsAudio(audioBlob);
                await sleep(1000);
            }
        }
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

    private async playTtsAudio(audioBlob: Blob): Promise<void> {
        const url = URL.createObjectURL(audioBlob);

        const audio = new Audio(url);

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

                    reject(new Error("No se pudo reproducir el audio TTS."));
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
