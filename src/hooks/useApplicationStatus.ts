// src/hooks/useApplicationStatus.ts

import { useEffect, useState } from "react";

import useEvent from "@/core/events/useEvent";
import useSocket from "@/core/socket/useSocket";

import type { ApplicationStatus } from "@/shared/models/ApplicationStatus";

import { MessageType } from "@/shared/socket/MessageType";

export default function useApplicationStatus() {
    const socket = useSocket();

    const [status, setStatus] = useState<ApplicationStatus | null>(null);

    useEvent<ApplicationStatus>(MessageType.ApplicationStatus, data => {
        setStatus(data);
    });

    useEffect(() => {
        if (!socket.connected) {
            return;
        }

        socket.send({
            type: MessageType.ApplicationGetStatus,
            data: {}
        });
    }, [socket.connected]);

    return status
        ? {
              ...status,

              socket: {
                  connected: socket.connected
              }
          }
        : null;
}
