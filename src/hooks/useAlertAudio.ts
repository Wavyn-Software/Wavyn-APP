// src/hooks/useAlertAudio.ts

"use client";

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
    const socket = useSocket();

    useEffect(() => {
        if (!enabled) {
            return;
        }

        async function play() {
            await AlertAudioService.play(alert);

            socket.send({
                type: MessageType.AlertAudioEnded,

                data: {
                    id: alert.id
                }
            });
        }

        void play();
    }, [alert.id, enabled, socket.send]);
}
