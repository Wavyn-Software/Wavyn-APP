// src/routes/(overlay)/tts/page.tsx

import { useEffect, useState } from "react";

import useEvent from "@/core/events/useEvent";
import useSocket from "@/core/socket/useSocket";

import { useOverlaySettingsOf } from "@/hooks/useOverlaySettings";

import TtsQueueService from "@/services/TtsQueueService";

import type { TtsSettings } from "@/shared/models/TtsSettings";
import { MessageType } from "@/shared/socket/MessageType";

/** Lee en voz alta lo que manda el servidor (!tts del chat y /say). No se ve nada. */
export default function TtsOverlay() {
    const { settings, loading, updateFromServer } = useOverlaySettingsOf("tts");
    const { connected, send } = useSocket();
    const [queue] = useState(() => new TtsQueueService());

    const { enabled, voice, volume } = settings;

    useEvent<TtsSettings>(MessageType.TtsSettingsUpdated, updateFromServer);
    useEvent<{ text: string }>(MessageType.TtsSpeak, ({ text }) => queue.add(text));

    useEffect(() => {
        // eslint-disable-next-line react-hooks/immutability -- es una cola, no estado de React
        queue.voice = voice;
        queue.setVolume(volume);
    }, [queue, voice, volume]);

    // Al desactivarlo se calla
    useEffect(() => {
        if (!enabled) queue.stop();
    }, [queue, enabled]);

    useEffect(() => () => queue.stop(), [queue]);

    // Con sus ajustes ya leídos: desde entonces se puede usar /say
    useEffect(() => {
        if (!connected || loading) return;

        send({ type: MessageType.TtsOverlayConnect, data: {} });

        return () => send({ type: MessageType.TtsOverlayDisconnect, data: {} });
    }, [connected, loading, send]);

    return null;
}
