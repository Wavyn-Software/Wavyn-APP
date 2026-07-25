"use client";

import { AnimatePresence } from "framer-motion";

import Alert from "@/components/Alerts/Alert";

import useCurrentAlert from "@/core/alerts/useCurrentAlert";

export default function Alerts() {
    const { current } = useCurrentAlert();

    return (
        <div
            className="overlay-root"
            style={{ position: "relative" }}
        >
            <AnimatePresence mode="wait">
                {current ? (
                    <Alert
                        key={current.id}
                        alert={current}
                    />
                ) : null}
            </AnimatePresence>
        </div>
    );
}
