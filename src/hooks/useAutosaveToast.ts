// src/hooks/useAutosaveToast.ts

import { useEffect } from "react";

import { useToast } from "@wavyn/core/toast/ToastContext";

import { t } from "@wavyn/core/i18n";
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
            showToast("info", { id: TOAST_ID, title: t("streamInfoSection.saving"), loading: true, duration: 0 });
        } else if (status === "saved") {
            showToast("success", {
                id: TOAST_ID,
                title: t("app.autosaveToast.changesSaved"),
                message: t("app.autosaveToast.theyWereSavedAutomatically"),
                duration: 2000
            });
        }
    }, [status, showToast]);
}
