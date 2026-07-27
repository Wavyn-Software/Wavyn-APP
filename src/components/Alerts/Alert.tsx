// src/components/Alerts/Alert.tsx
"use client";

import { motion } from "framer-motion";
import { useEffect } from "react";

import type { AlertView } from "@/shared/models/AlertView";
import { resolveAlertAssetUrl } from "./resolveAlertAssetUrl";

import useFont from "@/hooks/useFont";

interface Props {
    alert: AlertView;

    playAudio?: boolean;
}

function resolvePluralText(text: string, isPlural: boolean) {
    return text.replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, singular: string, plural: string) => (isPlural ? plural : singular));
}

export default function Alert({ alert, playAudio = true }: Readonly<Props>) {
    const visual = alert.visual ?? {};

    useFont({
        id: visual.fontId,
        family: visual.fontFamily
    });

    useEffect(() => {
        if (!playAudio) {
            return;
        }

        const soundUrl = resolveAlertAssetUrl(alert.sound, "audio");

        if (!soundUrl) {
            return;
        }

        const audio = new Audio(soundUrl);

        audio.currentTime = 0;

        void audio.play().catch(() => undefined);

        return () => {
            audio.pause();
            audio.src = "";
        };
    }, [alert.id, alert.sound, playAudio]);

    const iconMap: Record<string, string> = {
        follow: "❤️",
        subscribe: "⭐",
        "subscribe-gifted": "🎁",
        "subscribe-prime": "👑",
        raid: "👥",
        donation: "💶",
        cheer: "💎"
    };

    const icon = iconMap[alert.type] ?? "✨";

    const pluralValue =
        Number(alert.payload?.count ?? 0) ||
        Number(alert.payload?.months ?? 0) ||
        Number(alert.payload?.viewers ?? 0) ||
        Number(alert.payload?.bits ?? 0);

    const isPlural = pluralValue > 1;

    const alertTitle = resolvePluralText(alert.title, isPlural);
    const alertMessage = resolvePluralText(alert.message, isPlural);

    return (
        <motion.div
            className="alert"
            initial={{ opacity: 0, y: 32, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -32, scale: 0.96 }}
            transition={{
                duration: 0.28,
                ease: "easeOut"
            }}
            style={{
                maxWidth: visual.maxWidth,
                maxHeight: visual.maxHeight
            }}
        >
            <div className="alert__icon">{icon}</div>

            <div
                className="alert__content"
                style={{
                    background: visual.backgroundColor ?? "rgba(0,0,0,0.8)",
                    color: visual.textColor ?? "#ffffff",
                    textAlign: visual.alignment ?? "left",
                    fontFamily: visual.fontFamily ?? "Arial"
                }}
            >
                <h2
                    style={{
                        fontSize: `${(visual.fontSize ?? 28) + 2}px`
                    }}
                >
                    {alertTitle}
                </h2>

                <p
                    style={{
                        fontSize: `${visual.fontSize ?? 28}px`
                    }}
                >
                    {alertMessage}
                </p>
            </div>
        </motion.div>
    );
}
