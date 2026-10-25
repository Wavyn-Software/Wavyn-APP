// src/hooks/useApplicationStatus.ts

import { useCallback, useEffect, useState } from "react";

import useEvent from "@/core/events/useEvent";
import useSocket from "@/core/socket/useSocket";

import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";

import { MessageType } from "@/shared/socket/MessageType";

export default function useApplicationStatus() {
    const socket = useSocket();

    const [status, setStatus] = useState<ApplicationStatus | null>(null);

    const refresh = useCallback(() => {
        if (!socket.connected) {
            return;
        }

        socket.send({
            type: MessageType.ApplicationGetStatus,
            data: {}
        });
    }, [socket]);

    // Respuesta a la consulta inicial (ApplicationGetStatus).
    useEvent<ApplicationStatus>(MessageType.ApplicationStatus, data => {
        setStatus(data);
    });

    // Cambios que avisa el servidor (vincular/desvincular cuentas, realtime…):
    // sin esto, el estado no se actualizaba hasta recargar la página.
    useEvent<ApplicationStatus>(MessageType.ApplicationStatusUpdated, data => {
        setStatus(data);
    });

    useEffect(() => {
        refresh();
    }, [refresh]);

    return {
        status: status
            ? {
                  ...status,

                  socket: {
                      connected: socket.connected
                  }
              }
            : null,

        refresh
    };
}
