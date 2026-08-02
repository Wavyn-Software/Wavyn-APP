// src/core/alerts/AlertContext.ts
import { createContext } from "react";

import type { AlertView } from "@/shared/models/AlertView";

export interface AlertContextType {
    current: AlertView | null;

    setCurrent(alert: AlertView | null): void;
}

export const AlertContext = createContext<AlertContextType>({
    current: null,

    setCurrent: () => {}
});
