// src/hooks/useAlertAudio.ts

import { useEffect } from "react";

import useSocket from "@/core/socket/useSocket";

import AlertAudioService from "@/services/AlertAudioService";

import type { AlertView } from "@/shared/models/AlertView";

import { MessageType } from "@/shared/socket/MessageType";

interface Options {
    alert: AlertView;

    enabled?: boolean;
}

export default function useAlertAudio({
    alert,

    enabled = true
}: Readonly<Options>) {
    const { send } = useSocket();

    useEffect(() => {
        if (!enabled) {
            return;
        }

        async function play() {
            try {
                await AlertAudioService.play(alert);
            } catch (error) {
                // P. ej. el navegador bloquea el autoplay si no se ha interactuado con la página.
                console.warn("[AlertAudio] No se pudo reproducir el audio de la alerta:", error);
            } finally {
                // Siempre se avisa al servidor: si no, la cola espera al timeout de audio (60 s).
                send({
                    type: MessageType.AlertAudioEnded,

                    data: {
                        id: alert.id
                    }
                });
            }
        }

        void play();
        // Una vez por alerta: si llega la misma con otros datos, no se repite el sonido.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [alert.id, enabled, send]);
}
