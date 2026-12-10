// src/core/socket/useSocket.ts
import { useContext } from "react";

import { SocketContext } from "./SocketContext";

export default function useSocket() {
    const context = useContext(SocketContext);

    if (!context) throw new Error("SocketProvider no encontrado");

    return context;
}
