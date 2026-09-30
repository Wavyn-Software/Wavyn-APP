// src/components/Autosave/AutosaveStatus.tsx

"use client";

import { AnimatePresence, motion } from "framer-motion";

export type AutosaveStatusType = "idle" | "saving" | "saved";

interface Props {
    status: AutosaveStatusType;
}

export default function AutosaveStatus({ status }: Readonly<Props>) {
    return (
        <div className="autosave-status-slot">
            <AnimatePresence mode="wait">
                {status !== "idle" && (
                    <motion.div
                        key={status}
                        className={`autosave-status autosave-status--${status}`}
                        initial={{
                            opacity: 0,
                            y: -4,
                            scale: 0.98
                        }}
                        animate={{
                            opacity: 1,
                            y: 0,
                            scale: 1
                        }}
                        exit={{
                            opacity: 0,
                            y: -4,
                            scale: 0.98
                        }}
                        transition={{
                            duration: 0.2,
                            ease: "easeOut"
                        }}
                    >
                        {status === "saving" ? (
                            <>
                                <span className="autosave-status__spinner" />

                                <span>Guardando...</span>
                            </>
                        ) : (
                            <>
                                <span className="autosave-status__check">✓</span>

                                <span>Cambios guardados automáticamente</span>
                            </>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
