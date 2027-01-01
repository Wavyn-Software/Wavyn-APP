// src/hooks/useChannelCommands.ts

import { useEffect, useState } from "react";

import { apiRequest } from "@wavyn/core/lib/api";
import type { ChannelCommand } from "@wavyn/core/shared/ChannelCommand";

import useEvent from "@/core/events/useEvent";
import useSocket from "@/core/socket/useSocket";
import { MessageType } from "@/shared/socket/MessageType";

/** Los comandos que se han hecho en el canal desde Wavyn - Moderation (desktop/src/server/moderators.rs). */
export default function useChannelCommands(): readonly ChannelCommand[] {
    const { connected } = useSocket();
    const [commands, setCommands] = useState<ChannelCommand[]>([]);

    useEvent<ChannelCommand[]>(MessageType.ChatCommands, setCommands);

    // Al abrir la página, y al volver a conectar: los que han llegado mientras tanto
    useEffect(() => {
        if (!connected) return;

        let closed = false;

        apiRequest<ChannelCommand[]>("/api/chat/commands")
            .then(list => !closed && setCommands(list))
            .catch(error => console.warn("[Multi Chat] No se pudieron cargar los comandos de los moderadores:", error));

        return () => {
            closed = true;
        };
    }, [connected]);

    return commands;
}
