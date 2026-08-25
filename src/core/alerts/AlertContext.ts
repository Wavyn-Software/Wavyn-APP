// src/core/alerts/AlertContext.ts

import { type Dispatch, type SetStateAction, createContext } from "react";

import type { AlertView } from "@/shared/models/AlertView";

export interface AlertContextType {
    current: AlertView | null;

    setCurrent: Dispatch<SetStateAction<AlertView | null>>;
}

export const AlertContext = createContext<AlertContextType>({
    current: null,

    setCurrent: () => {}
});
