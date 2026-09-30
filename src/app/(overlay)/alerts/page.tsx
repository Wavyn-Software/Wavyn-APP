// src/app/(overlay)/alerts/page.tsx

"use client";

import { AnimatePresence } from "framer-motion";

import Alert from "@/components/Alerts/Alert";

import useCurrentAlert from "@/core/alerts/useCurrentAlert";

export default function Alerts() {
    const { current } = useCurrentAlert();

    return (
        <main className="overlay-root">
            <AnimatePresence mode="wait">
                {current ? (
                    <Alert
                        key={current.id}
                        alert={current}
                    />
                ) : null}
            </AnimatePresence>
        </main>
    );
}
