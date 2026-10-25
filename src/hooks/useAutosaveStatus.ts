// src/hooks/useAutosaveStatus.ts

"use client";

import { useEffect, useRef, useState } from "react";

export type AutosaveStatusType = "idle" | "saving" | "saved";

interface Options {
    savedDuration?: number;
}

export default function useAutosaveStatus(saving: boolean, options: Options = {}) {
    const { savedDuration = 2000 } = options;

    const [status, setStatus] = useState<AutosaveStatusType>("idle");

    const hasSaved = useRef(false);

    useEffect(() => {
        if (saving) {
            hasSaved.current = true;

            setStatus("saving");

            return;
        }

        if (!hasSaved.current) {
            return;
        }

        setStatus("saved");

        const timeout = window.setTimeout(() => {
            setStatus("idle");

            hasSaved.current = false;
        }, savedDuration);

        return () => {
            window.clearTimeout(timeout);
        };
    }, [saving, savedDuration]);

    return status;
}
