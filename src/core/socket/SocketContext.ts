// src/core/socket/SocketContext.ts

import { createContext } from "react";

import type { SocketContextType } from "@/shared/socket/SocketContextType";

export const SocketContext = createContext<SocketContextType | null>(null);
