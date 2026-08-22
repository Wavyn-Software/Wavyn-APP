// hooks/useAlertAudio.ts

"use client";

import { useEffect } from "react";

import AlertAudioService from "@/services/AlertAudioService";

import type { AlertView } from "@/shared/models/AlertView";

interface Options {
    alert: AlertView;

    enabled?: boolean;
}

export default function useAlertAudio({
    alert,

    enabled = true
}: Readonly<Options>) {
    useEffect(() => {
        if (!enabled) {
            return;
        }

        void AlertAudioService.play(alert);
    }, [alert.id, enabled]);
}
