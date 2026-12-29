// src/hooks/useAutosaveStatus.ts

import { useEffect, useState } from "react";

export type AutosaveStatusType = "idle" | "saving" | "saved";

interface Options {
    savedDuration?: number;
}

export default function useAutosaveStatus(saving: boolean, options: Options = {}) {
    const { savedDuration = 2000 } = options;

    const [status, setStatus] = useState<AutosaveStatusType>("idle");

    const [previousSaving, setPreviousSaving] = useState(false);

    if (saving !== previousSaving) {
        setPreviousSaving(saving);
        setStatus(saving ? "saving" : "saved");
    }

    useEffect(() => {
        if (status !== "saved") return;

        const timeout = window.setTimeout(() => setStatus("idle"), savedDuration);

        return () => window.clearTimeout(timeout);
    }, [status, savedDuration]);

    return status;
}
