// src/core/alerts/AlertProvider.tsx
"use client";

import { PropsWithChildren, useEffect, useMemo, useState } from "react";

import { AlertView } from "@/shared/models/AlertView";

import { AlertContext } from "./AlertContext";

export default function AlertProvider({ children }: Readonly<PropsWithChildren>) {
    const [current, setCurrent] = useState<AlertView | null>(null);

    useEffect(() => {
        console.log("AlertProvider current:", current);
    }, [current]);

    const value = useMemo(
        () => ({
            current,

            setCurrent
        }),
        [current]
    );

    return <AlertContext.Provider value={value}>{children}</AlertContext.Provider>;
}
