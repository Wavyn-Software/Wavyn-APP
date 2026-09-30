// src/hooks/useAutosaveStatus.ts

"use client";

import { useEffect, useRef, useState } from "react";

import type { AutosaveStatusType } from "@/components/Autosave/AutosaveStatus";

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
