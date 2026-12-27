// src/components/MultiChat/ChatModesSection.tsx

import { useCallback, useEffect, useState } from "react";

import CoreChatModesSection, { type ChatModesChange } from "@wavyn/core/components/Moderation/ChatModesSection";
import { apiRequest } from "@wavyn/core/lib/api";
import type { ChatModes, ChatModesState } from "@wavyn/core/shared/ChatModes";
import { Platform } from "@wavyn/core/shared/Platform";

import ReconnectButton from "@/components/Layout/ReconnectButton";
import openExternal from "@/lib/openExternal";

/** Otro moderador puede cambiarlos desde Twitch: se vuelven a leer mientras se ven. */
const REFRESH_MS = 15_000;

interface Props {
    /** Con la cuenta de Twitch conectada. */
    twitch: boolean;
    /** El canal de Kick, si está conectado. */
    kickChannel: string | null;
}

/** Los modos del chat (de Wavyn-Core) de la cuenta de Twitch conectada en Wavyn. */
export default function ChatModesSection({ twitch, kickChannel }: Readonly<Props>) {
    const [state, setState] = useState<ChatModesState | null>(null);
    const [problem, setProblem] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            setState(await apiRequest<ChatModesState>("/api/twitch/chat-modes"));
            setProblem(null);
        } catch (error) {
            setProblem(error instanceof Error ? error.message : "No se han podido leer los modos del chat.");
        }
    }, []);

    useEffect(() => {
        if (!twitch) return;

        void load();
        const interval = window.setInterval(() => void load(), REFRESH_MS);

        return () => window.clearInterval(interval);
    }, [twitch, load]);

    async function update(change: ChatModesChange) {
        const result = await apiRequest<{ modes?: ChatModes; shield?: boolean }>("/api/twitch/chat-modes", {
            method: "PUT",
            body: change
        });

        setState(current =>
            current && !current.needsReconnect
                ? { ...current, modes: result.modes ?? current.modes, shield: result.shield ?? current.shield }
                : current
        );
    }

    const ready = state && !state.needsReconnect ? state : null;

    let notice: string | null = null;
    if (!twitch) notice = "Conecta Twitch en el inicio de Wavyn para ver y cambiar los modos de su chat.";
    else if (state?.needsReconnect) notice = "A la cuenta de Twitch le faltan los permisos de los modos del chat.";
    else if (problem) notice = problem;

    return (
        <CoreChatModesSection
            modes={ready?.modes ?? null}
            shield={ready ? ready.shield : null}
            update={update}
            notice={notice}
            reconnect={
                twitch &&
                state?.needsReconnect && (
                    <ReconnectButton
                        platform={Platform.Twitch}
                        onConnected={() => void load()}
                    />
                )
            }
            kickLink={kickChannel ? `https://kick.com/popout/${encodeURIComponent(kickChannel)}/chat` : null}
            openLink={url => void openExternal(url)}
        />
    );
}
