// src/core/alerts/useCurrentAlert.ts
import { useContext } from "react";

import { AlertContext } from "./AlertContext";

export default function useCurrentAlert() {
    return useContext(AlertContext);
}
