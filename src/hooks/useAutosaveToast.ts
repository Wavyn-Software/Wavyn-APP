// src/hooks/useAutosaveToast.ts

"use client";

import { useEffect } from "react";

import { useToast } from "@/core/toast/ToastContext";

import useAutosaveStatus from "@/hooks/useAutosaveStatus";

const TOAST_ID = "autosave";

/**
 * Muestra el estado del autoguardado como un único toast que se actualiza:
 * "Guardando..." mientras se guarda y "Cambios guardados" al terminar.
 */
export default function useAutosaveToast(saving: boolean) {
    const { showToast } = useToast();

    const status = useAutosaveStatus(saving);

    useEffect(() => {
        if (status === "saving") {
            showToast("info", { id: TOAST_ID, title: "Guardando...", loading: true, duration: 0 });
        } else if (status === "saved") {
            showToast("success", {
                id: TOAST_ID,
                title: "Cambios guardados",
                message: "Se han guardado automáticamente.",
                duration: 2000
            });
        }
    }, [status, showToast]);
}
