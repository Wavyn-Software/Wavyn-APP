// services/AlertAudioService.ts

"use client";

import type { AlertView } from "@/shared/models/AlertView";

import { resolveAlertAssetUrl } from "@/components/Alerts/resolveAlertAssetUrl";

class AlertAudioService {
    async play(alert: AlertView): Promise<void> {
        const playTts = async () => {
            if (!alert.tts?.enabled) {
                return;
            }

            const message = alert.payload?.message;

            if (!message) {
                return;
            }

            try {
                const response = await fetch("/api/tts", {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        text: message,
                        voice: alert.tts.voice
                    })
                });

                if (!response.ok) {
                    return;
                }

                const blob = await response.blob();

                const url = URL.createObjectURL(blob);

                const audio = new Audio(url);

                audio.addEventListener(
                    "ended",
                    () => {
                        URL.revokeObjectURL(url);
                    },
                    { once: true }
                );

                audio.addEventListener(
                    "error",
                    () => {
                        URL.revokeObjectURL(url);
                    },
                    { once: true }
                );

                await audio.play();
            } catch {
                // El error del TTS no debe romper la alerta.
            }
        };

        const soundUrl = resolveAlertAssetUrl(alert.sound, "audio");

        if (!soundUrl) {
            await playTts();
            return;
        }

        try {
            await new Promise<void>(resolve => {
                const audio = new Audio(soundUrl);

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

                void audio.play().catch(() => {
                    finish();
                });
            });
        } catch {
            // Si falla el sonido continuamos igualmente con el TTS.
        }

        await playTts();
    }
}

export default new AlertAudioService();
